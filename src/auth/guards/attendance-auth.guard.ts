import { createHash } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import * as jwt from 'jsonwebtoken';
import { AuthService as AttendanceAuthService, AuthUserProfile } from '../auth.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ATTENDANCE_ROLES_KEY, AttendanceRole } from '../decorators/roles.decorator';

const COOKIE_NAMES = ['dk_access_token', 'access_token', 'token'];
const SESSION_CACHE_TTL_MS = 5_000;
const SESSION_CACHE_MAX = 1000;
const BUILTIN_ROLES = new Set(['employee', 'manager', 'hr', 'director', 'admin']);

interface CachedSession {
  user: AuthUserProfile;
  expiresAt: number;
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function mapLocalRolesToAttendanceRole(roles: unknown): AttendanceRole {
  const arr = Array.isArray(roles) ? roles : roles ? [roles] : [];
  const joined = arr.map((r) => String(r).toLowerCase()).join(' ');
  if (joined.includes('admin') || joined.includes('super')) return 'admin';
  if (joined.includes('director') || joined.includes('bgd') || joined.includes('giam_doc')) return 'director';
  if (joined.includes('hr') || joined.includes('nhan_su') || joined.includes('cham_cong')) return 'hr';
  if (joined.includes('manager') || joined.includes('leader') || joined.includes('truong_phong')) return 'manager';
  return 'employee';
}

@Injectable()
export class AttendanceAuthGuard implements CanActivate {
  private static readonly sharedSessionCache = new Map<string, CachedSession>();

  static clearSessionCache() {
    AttendanceAuthGuard.sharedSessionCache.clear();
  }

  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
    private readonly attendanceAuthService: AttendanceAuthService,
  ) {}

  private getCached(key: string): AuthUserProfile | null {
    const entry = AttendanceAuthGuard.sharedSessionCache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      AttendanceAuthGuard.sharedSessionCache.delete(key);
      return null;
    }
    return entry.user;
  }

  private setCached(key: string, user: AuthUserProfile) {
    if (AttendanceAuthGuard.sharedSessionCache.size >= SESSION_CACHE_MAX) {
      const oldestKey = AttendanceAuthGuard.sharedSessionCache.keys().next().value;
      if (oldestKey) AttendanceAuthGuard.sharedSessionCache.delete(oldestKey);
    }
    AttendanceAuthGuard.sharedSessionCache.set(key, {
      user,
      expiresAt: Date.now() + SESSION_CACHE_TTL_MS,
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const authHeader = String(req.headers?.authorization || '');
    const rawCookieHeader =
      typeof req.headers?.cookie === 'string' ? req.headers.cookie : undefined;

    let token: string | undefined;
    if (authHeader.toLowerCase().startsWith('bearer ')) {
      token = authHeader.slice(7).trim();
    }
    if (!token) {
      const cookies = req.cookies || parseCookies(rawCookieHeader);
      for (const name of COOKIE_NAMES) {
        if (cookies?.[name]) {
          token = String(cookies[name]).trim();
          break;
        }
      }
    }

    if (!token && !rawCookieHeader) {
      throw new UnauthorizedException('Chưa đăng nhập. Vui lòng đăng nhập để tiếp tục.');
    }

    const cacheKey = createHash('sha256')
      .update(`${token || ''}|${rawCookieHeader || ''}`)
      .digest('hex');

    let user = this.getCached(cacheKey);

    if (!user) {
      // 1. Thử xác thực local JWT (DK Request / tài khoản nội bộ)
      if (token) {
        const jwtSecret =
          this.configService.get<string>('jwt.secret') ||
          process.env.JWT_SECRET ||
          process.env.SECRET_KEY ||
          'default_secret_dkrequest_key';
        try {
          const decoded = jwt.verify(token, jwtSecret) as Record<string, any>;
          if (decoded && (decoded.id || decoded.username || decoded.employee_code)) {
            const empCode = String(decoded.employee_code || decoded.username || decoded.id || '');
            const baseRole = mapLocalRolesToAttendanceRole(decoded.roles || decoded.role);
            const override = await this.attendanceAuthService.resolveLocalAccountOverride(
              empCode,
              baseRole,
            );
            user = {
              employeeCode: empCode,
              machineUserId: decoded.MaChamCong ? Number(decoded.MaChamCong) : null,
              employeeName: String(decoded.name || decoded.username || decoded.email || ''),
              departmentName: String(decoded.department || decoded.departmentName || ''),
              title: String(decoded.position || ''),
              role: override.role,
              allowedDepartments: override.allowedDepartments,
              hrmId: decoded.id ?? null,
              username: String(decoded.username || decoded.employee_code || decoded.email || ''),
              avatar: decoded.avatar || null,
            };
          }
        } catch {
          // Không phải local JWT -> tiếp tục xác thực qua HRM token / cookie
        }
      }

      // 2. Xác thực phiên HRM (FE Chấm công Web & APK Capacitor)
      if (!user) {
        user = await this.attendanceAuthService.getMeFromHrmOrToken(
          token,
          rawCookieHeader,
        );
      }

      this.setCached(cacheKey, user);
    }

    req.user = user;
    req.auth = user;

    // 3. Kiểm tra phân quyền vai trò nếu endpoint yêu cầu
    const requiredRoles = this.reflector.getAllAndOverride<AttendanceRole[]>(
      ATTENDANCE_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredRoles && requiredRoles.length > 0) {
      const roleStr = String(user.role || '');
      const allowedByList = requiredRoles.includes(roleStr as AttendanceRole);
      if (!allowedByList) {
        // Nếu là vai trò tùy chỉnh trong att_roles và endpoint không chỉ dành riêng cho Admin
        const isAdminOnly = requiredRoles.every((r) => r === 'admin');
        const allowedCustom =
          !isAdminOnly &&
          !BUILTIN_ROLES.has(roleStr) &&
          (await this.attendanceAuthService.isValidCustomRole(roleStr));
        if (!allowedCustom) {
          throw new ForbiddenException(
            'Bạn không có quyền thực hiện thao tác này.',
          );
        }
      }
    }

    return true;
  }
}
