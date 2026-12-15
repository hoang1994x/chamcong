import { ForbiddenException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HrmIntegrationService } from '../hrm/services/hrm-integration.service';
import { OrgStructureService } from '../org-structure/org-structure.service';
import { AttendanceSettingsService } from '../settings/services/attendance-settings.service';

export interface AuthUserProfile {
  employeeCode: string;
  machineUserId: number | null;
  employeeName: string;
  departmentName: string;
  title: string;
  role: string;
  allowedDepartments?: string[];
  companyDepartments?: string[];
  managedOrgUnitIds?: number[];
  managedCompanyCodes?: string[];
  highestRankOrder?: number | null;
  activePositions?: Array<{
    positionId: number;
    positionCode: string;
    positionTitle: string;
    orgUnitId: number;
    orgUnitName: string;
    unitType: string;
    rankOrder: number;
    assignmentType: string;
  }>;
  hrmId?: string | number | null;
  username?: string;
  avatar?: string | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly configService: ConfigService,
    private readonly hrmService: HrmIntegrationService,
    private readonly settingsService: AttendanceSettingsService,
    @Optional() private readonly orgService?: OrgStructureService,
  ) {}

  private getHrmBaseUrl(): string {
    const raw =
      this.configService.get<string>('HRM_AUTH_BASE_URL') ||
      this.configService.get<string>('VITE_HRM_ROOT_URL') ||
      'https://hrmserver.dkpharma.io.vn';
    return raw.replace(/\/+$/, '');
  }

  private getFallbackHrmBaseUrl(): string {
    const raw =
      this.configService.get<string>('HRM_API_BASE_URL') ||
      'https://server.dkpharma.io.vn';
    return raw.replace(/\/+$/, '');
  }

  decodeJwtPayload(token: string): Record<string, any> | null {
    try {
      const parts = String(token || '').split('.');
      if (parts.length < 2) return null;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const json = Buffer.from(padded, 'base64').toString('utf8');
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  isJwtExpired(payload: Record<string, any> | null): boolean {
    if (!payload || typeof payload.exp !== 'number') return false;
    return Date.now() >= payload.exp * 1000;
  }

  private mapHrmRole(rawRoles: any): AuthUserProfile['role'] {
    const list: string[] = [];
    if (Array.isArray(rawRoles)) {
      for (const r of rawRoles) {
        if (typeof r === 'string') list.push(r.toLowerCase());
        else if (r && typeof r === 'object') {
          if (r.code) list.push(String(r.code).toLowerCase());
          if (r.name) list.push(String(r.name).toLowerCase());
          if (r.roleKey) list.push(String(r.roleKey).toLowerCase());
        }
      }
    } else if (typeof rawRoles === 'string') {
      list.push(rawRoles.toLowerCase());
    }

    const joined = list.join(' ');
    if (joined.includes('admin') || joined.includes('super')) return 'admin';
    if (joined.includes('director') || joined.includes('giam_doc') || joined.includes('bgd')) return 'director';
    if (joined.includes('hr') || joined.includes('nhan_su') || joined.includes('cham_cong')) return 'hr';
    if (joined.includes('manager') || joined.includes('truong_phong') || joined.includes('quan_ly')) return 'manager';
    return 'employee';
  }

  private normalizeAvatarUrl(rawAvatar: any, baseUrl: string): string | null {
    if (!rawAvatar || typeof rawAvatar !== 'string') return null;
    const trimmed = rawAvatar.trim();
    if (!trimmed) return null;
    if (/^(https?:\/\/|data:)/i.test(trimmed)) return trimmed;
    const cleanBase = baseUrl.replace(/\/+$/, '');
    return trimmed.startsWith('/') ? `${cleanBase}${trimmed}` : `${cleanBase}/${trimmed}`;
  }

  private async fetchHrmProfile(token?: string, rawCookieHeader?: string): Promise<Record<string, any> | null> {
    const primaryBase = this.getHrmBaseUrl();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (rawCookieHeader) headers.Cookie = rawCookieHeader;

    for (const url of [`${primaryBase}/users/me`, `${primaryBase}/api/v1/auth/me`]) {
      try {
        const res = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
        if (res.status === 401 || res.status === 403) {
          throw new UnauthorizedException('Phiên đăng nhập HRM đã hết hạn hoặc không hợp lệ.');
        }
        if (res.ok) {
          const data: any = await res.json();
          const profile = data?.user || data?.data || data;
          if (profile && typeof profile === 'object') return profile;
        }
      } catch (err: any) {
        if (err instanceof UnauthorizedException) throw err;
      }
    }
    return null;
  }

  private async resolveEmployeeProfile(
    usernameOrCode: string,
    hrmUserData?: Record<string, any> | null,
    jwtPayload?: Record<string, any> | null,
  ): Promise<AuthUserProfile> {
    const codeCandidate = String(
      hrmUserData?.employeeCode ||
        hrmUserData?.employee_code ||
        hrmUserData?.username ||
        jwtPayload?.employeeCode ||
        jwtPayload?.username ||
        jwtPayload?.sub ||
        usernameOrCode ||
        '',
    ).trim();

    let matchedEmp: any = null;
    if (codeCandidate) {
      try {
        const employees = await this.hrmService.listEmployees({ status: 'all' });
        const lower = codeCandidate.toLowerCase();
        const noZero = lower.replace(/^0+/, '') || '0';
        matchedEmp =
          employees.find(
            (e: any) =>
              String(e.employeeCode || '').trim().toLowerCase() === lower ||
              String(e.machineUserId || '') === codeCandidate,
          ) ||
          employees.find(
            (e: any) => (String(e.employeeCode || '').trim().toLowerCase().replace(/^0+/, '') || '0') === noZero,
          );
      } catch {
        // Fallback when DB lookup fails
      }
    }

    let role: string = this.mapHrmRole(
      hrmUserData?.roles ||
        hrmUserData?.role ||
        jwtPayload?.roles ||
        jwtPayload?.role ||
        'employee',
    );

    const resolvedCode = String(matchedEmp?.employeeCode || codeCandidate || usernameOrCode || '').trim();
    const resolvedUsername = String(
      hrmUserData?.username || jwtPayload?.username || usernameOrCode || '',
    ).trim();
    const candidateKeys = new Set<string>();
    for (const raw of [resolvedCode, resolvedUsername, codeCandidate, usernameOrCode]) {
      const lower = String(raw || '').trim().toLowerCase();
      if (!lower) continue;
      candidateKeys.add(lower);
      candidateKeys.add(lower.replace(/^0+/, '') || '0');
    }

    let allowedDepartments: string[] = [];
    let hasManualRole = false;
    try {
      const localAccounts = await this.settingsService.listUserAccounts();
      const matchedAcc = localAccounts.find((acc) => {
        if (!acc.active) return false;
        const u = String(acc.username || '').trim().toLowerCase();
        const c = String(acc.employeeCode || '').trim().toLowerCase();
        return (
          (u && (candidateKeys.has(u) || candidateKeys.has(u.replace(/^0+/, '') || '0'))) ||
          (c && (candidateKeys.has(c) || candidateKeys.has(c.replace(/^0+/, '') || '0')))
        );
      });
      if (matchedAcc?.role) {
        // Giữ nguyên roleKey từ att_user_accounts (bao gồm cả vai trò tùy chỉnh trong att_roles)
        role = String(matchedAcc.role).trim();
        hasManualRole = true;
      }
      if (matchedAcc?.allowedDepartments) {
        allowedDepartments = Array.from(
          new Set(
            String(matchedAcc.allowedDepartments)
              .split(/[,;]+/)
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        );
      }
    } catch {
      // Fallback to HRM role when local account table is unavailable
    }

    // Phân quyền tự động theo Cơ cấu Tổ chức VIP (bao gồm cả vị trí Chính thức & Kiêm nhiệm)
    let managedOrgUnitIds: number[] = [];
    let managedCompanyCodes: string[] = [];
    let companyDepartments: string[] = [];
    let highestRankOrder: number | null = null;
    let activePositions: AuthUserProfile['activePositions'] = [];
    if (this.orgService && resolvedCode) {
      try {
        const orgScope = await this.orgService.getUserOrgAuthorizationScope(resolvedCode);
        managedOrgUnitIds = orgScope.managedOrgUnitIds;
        managedCompanyCodes = orgScope.managedCompanyCodes;
        companyDepartments = orgScope.companyDepartments;
        highestRankOrder = orgScope.highestRankOrder;
        activePositions = orgScope.activePositions;

        // Union allowedDepartments từ cây tổ chức (không ghi đè cấu hình tay)
        if (orgScope.allowedDepartments.length > 0) {
          allowedDepartments = Array.from(
            new Set([...allowedDepartments, ...orgScope.allowedDepartments]),
          );
        }

        // Tự động nâng vai trò từ employee -> manager/director nếu nắm giữ vị trí quản lý
        // (giữ nguyên nếu tài khoản đã là admin / hr / hoặc được set tay)
        if (!hasManualRole && role !== 'admin' && role !== 'hr') {
          if (orgScope.derivedRole === 'director') {
            role = 'director';
          } else if (orgScope.derivedRole === 'manager' && role === 'employee') {
            role = 'manager';
          }
        }
      } catch {
        // Fallback an toàn nếu bảng org_units chưa sẵn sàng
      }
    }

    const adminOverrides = String(this.configService.get<string>('ADMIN_USERNAMES') || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (
      adminOverrides.some(
        (entry) => candidateKeys.has(entry) || candidateKeys.has(entry.replace(/^0+/, '') || '0'),
      )
    ) {
      role = 'admin';
    }

    const primaryBase = this.getHrmBaseUrl();
    const rawAvatar =
      hrmUserData?.avatar ||
      hrmUserData?.avatarUrl ||
      hrmUserData?.avatar_url ||
      hrmUserData?.photo ||
      hrmUserData?.photoUrl ||
      jwtPayload?.avatar ||
      null;

    return {
      employeeCode: matchedEmp?.employeeCode || codeCandidate || usernameOrCode,
      machineUserId: matchedEmp?.machineUserId ? Number(matchedEmp.machineUserId) : null,
      employeeName:
        matchedEmp?.employeeName ||
        hrmUserData?.fullName ||
        hrmUserData?.full_name ||
        hrmUserData?.name ||
        jwtPayload?.fullName ||
        jwtPayload?.name ||
        codeCandidate ||
        usernameOrCode,
      departmentName:
        matchedEmp?.departmentName ||
        hrmUserData?.departmentName ||
        (typeof hrmUserData?.department === 'string' ? hrmUserData.department : hrmUserData?.department?.name) ||
        jwtPayload?.departmentName ||
        'Chưa phân bổ',
      title: matchedEmp?.title || hrmUserData?.title || hrmUserData?.position || hrmUserData?.positionName || '',
      role,
      allowedDepartments,
      companyDepartments,
      managedOrgUnitIds,
      managedCompanyCodes,
      highestRankOrder,
      activePositions,
      hrmId: hrmUserData?.id || hrmUserData?.hrmId || jwtPayload?.hrmId || jwtPayload?.sub || null,
      username: hrmUserData?.username || jwtPayload?.username || usernameOrCode,
      avatar: this.normalizeAvatarUrl(rawAvatar, primaryBase),
    };
  }

  async loginWithHrm(username: string, password: string): Promise<{
    accessToken: string;
    refreshToken?: string;
    hrmId: string | number | null;
    user: AuthUserProfile;
    setCookies: string[];
  }> {
    const primaryBase = this.getHrmBaseUrl();
    const fallbackBase = this.getFallbackHrmBaseUrl();
    const candidates = [
      `${primaryBase}/api/v1/auth/login`,
      `${primaryBase}/auth/login`,
      `${fallbackBase}/auth/login`,
    ];

    let lastError = 'Không thể kết nối đến máy chủ HRM.';
    let responseData: any = null;
    let setCookies: string[] = [];

    for (const url of [...new Set(candidates)]) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ username: username.trim(), password }),
        });

        const text = await res.text();
        let json: any = null;
        if (text) {
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
        }

        if (res.status === 404) {
          continue;
        }

        if (!res.ok) {
          const msg = Array.isArray(json?.message)
            ? json.message.join(', ')
            : json?.message || 'Sai tên đăng nhập hoặc mật khẩu.';
          throw new UnauthorizedException(msg);
        }

        responseData = json;
        const headersAny = res.headers as any;
        if (typeof headersAny.getSetCookie === 'function') {
          setCookies = headersAny.getSetCookie();
        }
        break;
      } catch (err: any) {
        if (err instanceof UnauthorizedException) {
          throw err;
        }
        lastError = err?.message || lastError;
      }
    }

    if (!responseData) {
      throw new UnauthorizedException(lastError);
    }

    const accessToken =
      responseData.accessToken ||
      responseData.access_token ||
      responseData.token ||
      responseData.data?.accessToken ||
      responseData.data?.access_token ||
      responseData.data?.token;

    if (!accessToken) {
      throw new UnauthorizedException('Không nhận được mã xác thực JWT từ máy chủ HRM.');
    }

    const refreshToken =
      responseData.refreshToken ||
      responseData.refresh_token ||
      responseData.data?.refreshToken;

    const payload = this.decodeJwtPayload(accessToken);
    let hrmUser = responseData.user || responseData.data?.user || null;
    try {
      const fetchedProfile = await this.fetchHrmProfile(accessToken);
      if (fetchedProfile) {
        hrmUser = { ...(hrmUser || {}), ...fetchedProfile };
      }
    } catch {
      // Giữ profile từ response login nếu /users/me tạm thời không phản hồi
    }
    const user = await this.resolveEmployeeProfile(username.trim(), hrmUser, payload);

    return {
      accessToken,
      refreshToken,
      hrmId: responseData.hrmId ?? user.hrmId ?? null,
      user,
      setCookies,
    };
  }

  async getMeFromHrmOrToken(token?: string, rawCookieHeader?: string, verifiedOnly = false): Promise<AuthUserProfile> {
    if (!token && !rawCookieHeader) {
      throw new UnauthorizedException('Chưa đăng nhập.');
    }

    const hrmUser = await this.fetchHrmProfile(token, rawCookieHeader);
    if (hrmUser) {
      const payload = !verifiedOnly && token ? this.decodeJwtPayload(token) : null;
      return this.resolveEmployeeProfile(
        hrmUser?.username || hrmUser?.employeeCode || '',
        hrmUser,
        payload,
      );
    }

    // Fallback: giải mã JWT hợp lệ còn hạn khi HRM tạm thời không phản hồi
    if (token && !verifiedOnly) {
      const payload = this.decodeJwtPayload(token);
      if (payload && !this.isJwtExpired(payload)) {
        return this.resolveEmployeeProfile(
          payload.username || payload.employeeCode || payload.sub || '',
          null,
          payload,
        );
      }
    }

    throw new UnauthorizedException('Không xác minh được phiên đăng nhập.');
  }

  async requireOrganizationManager(authorization?: string, cookie?: string) {
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const user = await this.getMeFromHrmOrToken(token, cookie, true);
    if (!['admin', 'hr'].includes(user.role) || (user.role !== 'admin' && user.allowedDepartments?.length)) {
      throw new ForbiddenException('Bạn không có quyền cập nhật tổ chức ngoài phạm vi được giao.');
    }
  }

  async refreshFromHrm(rawCookieHeader?: string, existingToken?: string): Promise<{
    accessToken: string;
    user: AuthUserProfile;
  }> {
    const primaryBase = this.getHrmBaseUrl();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (rawCookieHeader) headers.Cookie = rawCookieHeader;
    if (existingToken) headers.Authorization = `Bearer ${existingToken}`;

    try {
      const res = await fetch(`${primaryBase}/api/v1/auth/refresh`, {
        method: 'POST',
        headers,
      });
      if (res.ok) {
        const data: any = await res.json();
        const accessToken = data?.accessToken || data?.access_token || data?.token;
        if (accessToken) {
          const user = await this.getMeFromHrmOrToken(accessToken, rawCookieHeader);
          return { accessToken, user };
        }
      }
    } catch {
      // Fallback below if existing token is still valid
    }

    if (existingToken) {
      const payload = this.decodeJwtPayload(existingToken);
      if (payload && !this.isJwtExpired(payload)) {
        const user = await this.resolveEmployeeProfile(
          payload.username || payload.employeeCode || payload.sub || '',
          null,
          payload,
        );
        return { accessToken: existingToken, user };
      }
    }

    throw new UnauthorizedException('Không thể khôi phục phiên đăng nhập.');
  }

  /**
   * Tra cứu role & allowedDepartments mới nhất trong att_user_accounts cho Local JWT.
   */
  async resolveLocalAccountOverride(
    usernameOrCode: string,
    fallbackRole: string,
  ): Promise<{ role: string; allowedDepartments: string[] }> {
    const clean = String(usernameOrCode || '').trim().toLowerCase();
    const noZero = clean.replace(/^0+/, '') || '0';
    if (!clean) return { role: fallbackRole, allowedDepartments: [] };
    try {
      const localAccounts = await this.settingsService.listUserAccounts();
      const matched = localAccounts.find((acc) => {
        if (!acc.active) return false;
        const u = String(acc.username || '').trim().toLowerCase();
        const c = String(acc.employeeCode || '').trim().toLowerCase();
        return (
          u === clean ||
          c === clean ||
          (u && (u.replace(/^0+/, '') || '0') === noZero) ||
          (c && (c.replace(/^0+/, '') || '0') === noZero)
        );
      });
      if (matched) {
        const allowedDepartments = matched.allowedDepartments
          ? Array.from(
              new Set(
                String(matched.allowedDepartments)
                  .split(/[,;]+/)
                  .map((s) => s.trim())
                  .filter(Boolean),
              ),
            )
          : [];
        return {
          role: matched.role ? String(matched.role).trim() : fallbackRole,
          allowedDepartments,
        };
      }
    } catch {
      // ignore
    }
    return { role: fallbackRole, allowedDepartments: [] };
  }

  /** Kiểm tra role tùy chỉnh có tồn tại trong att_roles hay không */
  async isValidCustomRole(roleKey: string): Promise<boolean> {
    const clean = String(roleKey || '').trim();
    if (!clean) return false;
    try {
      const roles = await this.settingsService.listRoles();
      return roles.some((r) => String(r.roleKey) === clean);
    } catch {
      return false;
    }
  }
}
