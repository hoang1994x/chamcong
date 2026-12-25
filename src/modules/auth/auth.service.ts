import { randomBytes } from 'node:crypto';
import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../database/prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuthService as AttendanceAuthService } from '../../auth/auth.service';

const moduleLogger = new Logger('AuthServiceLog');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly rbacService: RbacService,
    private readonly attendanceAuthService: AttendanceAuthService,
  ) {}

  async validateUserCredentials(identifier: string, passWord: string): Promise<any> {
    const rawId = String(identifier || '').trim();
    if (!rawId || !passWord) {
      throw new BadRequestException('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu');
    }

    // 1. Thử xác thực qua máy chủ HRM trước (giống hệt Chấm công)
    try {
      const hrmResult = await this.attendanceAuthService.loginWithHrm(rawId, passWord);
      if (hrmResult?.user) {
        const syncedUser = await this.findOrSyncUserFromHrm(hrmResult.user, rawId);
        if (syncedUser) {
          return { ...syncedUser, _hrmAccessToken: hrmResult.accessToken };
        }
      }
    } catch (hrmErr: any) {
      this.logger.debug(`HRM login fallback to local DB for "${rawId}": ${hrmErr?.message}`);
    }

    // 2. Fallback: tìm nhân viên trong bảng chung nhanvien theo Email hoặc Mã nhân viên (có/không số 0 đầu)
    const lower = rawId.toLowerCase();
    const noZero = lower.replace(/^0+/, '') || '0';
    let user = await this.prisma.users.findFirst({
      where: {
        OR: [
          { email: lower },
          { employee_code: rawId },
          { employee_code: rawId.toUpperCase() },
        ],
      },
    });

    if (!user && /^\d+$/.test(rawId)) {
      const candidates = await this.prisma.users.findMany({
        where: { deleted_at: null },
      });
      user =
        candidates.find((u) => {
          const code = String(u.employee_code || '').trim().toLowerCase();
          return (
            code === lower ||
            (code.replace(/^0+/, '') || '0') === noZero ||
            String(u.MaChamCong || '') === rawId
          );
        }) || null;
    }

    if (!user) {
      throw new UnauthorizedException(
        'Tên đăng nhập hoặc mật khẩu không chính xác',
      );
    }

    // Hỗ trợ cả mật khẩu dạng plain text cũ và mã hóa bcrypt
    let isPasswordValid = false;
    if (user.password && user.password === passWord) {
      isPasswordValid = true;
      try {
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(passWord, salt);
        await this.prisma.users.update({
          where: { id: user.id },
          data: { password: hashedPassword },
        });
      } catch (err) {
        moduleLogger.warn('[Auth] Failed to auto-hash plaintext password:', err);
      }
    } else if (user.password) {
      try {
        isPasswordValid = await bcrypt.compare(passWord, user.password);
      } catch {
        isPasswordValid = false;
      }
    }

    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Tên đăng nhập hoặc mật khẩu không chính xác',
      );
    }

    return user;
  }

  private async findOrSyncUserFromHrm(hrmProfile: any, rawUsername: string) {
    const empCode = String(hrmProfile.employeeCode || rawUsername || '').trim();
    const machineId = hrmProfile.machineUserId ? Number(hrmProfile.machineUserId) : null;
    const lower = empCode.toLowerCase();
    const noZero = lower.replace(/^0+/, '') || '0';

    let user = await this.prisma.users.findFirst({
      where: {
        OR: [
          ...(empCode ? [{ employee_code: empCode }] : []),
          ...(machineId ? [{ MaChamCong: machineId }] : []),
          ...(rawUsername.includes('@') ? [{ email: rawUsername.toLowerCase() }] : []),
        ],
      },
    });

    if (!user && empCode) {
      const all = await this.prisma.users.findMany({ where: { deleted_at: null } });
      user =
        all.find((u) => {
          const code = String(u.employee_code || '').trim().toLowerCase();
          return code === lower || (code.replace(/^0+/, '') || '0') === noZero;
        }) || null;
    }

    const defaultDept =
      (this.configService.get<string>('defaultDepartment') || 'Tổ chức').trim();
    const deptName = String(hrmProfile.departmentName || defaultDept).trim() || defaultDept;

    if (user) {
      const updateData: Record<string, any> = {};
      if (hrmProfile.avatar && !user.avatar) updateData.avatar = hrmProfile.avatar;
      if (hrmProfile.title && !user.position) updateData.position = hrmProfile.title;
      if (Object.keys(updateData).length > 0) {
        user = await this.prisma.users.update({
          where: { id: user.id },
          data: updateData,
        });
      }
      return user;
    }

    // Đảm bảo phòng ban tồn tại trong phongban trước khi tạo nhân viên mới
    await this.prisma.teams.upsert({
      where: { name: deptName },
      update: {},
      create: { name: deptName, description: 'Đồng bộ từ HRM' },
    });

    const domain = this.configService.get<string>('defaultEmailDomain') || 'dkpharma.io.vn';
    const safeEmail = rawUsername.includes('@')
      ? rawUsername.toLowerCase()
      : `${(empCode || rawUsername).toLowerCase()}@${domain}`;
    const defaultPwd =
      this.configService.get<string>('defaultUserPassword') ||
      randomBytes(24).toString('hex');
    const hashedPassword = await bcrypt.hash(defaultPwd, 10);

    return this.prisma.users.create({
      data: {
        employee_code: empCode || rawUsername,
        name: hrmProfile.employeeName || rawUsername,
        email: safeEmail,
        department: deptName,
        position: hrmProfile.title || 'Nhân viên',
        avatar: hrmProfile.avatar || null,
        password: hashedPassword,
      },
    });
  }

  async exchangeHrmProfileToRequestSession(hrmProfile: any) {
    const identifier = String(
      hrmProfile?.employeeCode ||
        hrmProfile?.username ||
        hrmProfile?.email ||
        hrmProfile?.employeeName ||
        '',
    ).trim();
    if (!identifier) {
      throw new UnauthorizedException('Không xác định được tài khoản từ phiên đăng nhập.');
    }
    const user = await this.findOrSyncUserFromHrm(hrmProfile, identifier);
    const loginRes = await this.login(user);
    return {
      valid: true,
      token: loginRes.token,
      accessToken: loginRes.token,
      refreshToken: loginRes.refreshToken,
      userInfo: loginRes.userInfo,
    };
  }

  async login(user: any) {
    const safePosition = user.position || 'Nhân viên';
    const payload = {
      id: user.id,
      email: user.email,
      name: user.name,
      department: user.department,
      position: safePosition,
      username: user.employee_code || user.id,
    };

    const token = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      expiresIn: (this.configService.get<string>('jwt.refreshExpiresIn') || '30d') as any,
    });

    try {
      await this.prisma.tokens.create({
        data: {
          user_id: user.id,
          token: token,
        },
      });
    } catch (err: any) {
      this.logger.warn(`Could not save token record: ${err.message}`);
    }

    const [userRoles, userPermissions] = await Promise.all([
      this.rbacService.getUserRoles(user.id),
      this.rbacService.getUserPermissions(user.id),
    ]);

    return {
      token,
      accessToken: token,
      refreshToken,
      userInfo: {
        id: user.id,
        name: user.name,
        email: user.email,
        department: user.department,
        position: safePosition,
        avatar: user.avatar,
        phoneNumber: user.phoneNumber,
        sex: user.sex,
        createdAt: user.createAt,
        updatedAt: user.updateAt,
        roles: userRoles,
        permissions: userPermissions,
      },
    };
  }

  /**
   * Xác thực Token (hỗ trợ cả token từ hệ thống nội bộ và token SSO từ HRM)
   * Tự động tạo mới hoặc đồng bộ thông tin nhân viên từ HRM vào cơ sở dữ liệu
   */
  async checkToken(token: string) {
    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    try {
      const decoded: any = this.jwtService.verify(token);
      const userId =
        typeof decoded.id === 'number'
          ? decoded.id
          : typeof decoded.sub === 'number'
            ? decoded.sub
            : null;
      const userEmail = decoded.email || decoded.mail;
      const empCode =
        decoded.employee_code || decoded.username || decoded.code || null;
      const fullName =
        decoded.name ||
        decoded.fullName ||
        decoded.fullname ||
        decoded.displayName ||
        (userEmail ? userEmail.split('@')[0] : 'HRM User');
      const defaultDept =
        this.configService.get<string>('defaultDepartment') || 'Tổ chức ';
      const depName =
        decoded.department ||
        decoded.department_name ||
        decoded.dept ||
        defaultDept;
      const position =
        decoded.position || decoded.title || decoded.job_title || 'NV';
      const avatar = decoded.avatar || decoded.picture || null;
      const phone =
        decoded.phoneNumber || decoded.phone || decoded.mobile || null;
      const sex = decoded.sex || decoded.gender || null;

      let user: any = null;
      if (userId) {
        user = await this.prisma.users.findUnique({ where: { id: userId } });
      }
      if (!user && userEmail) {
        user = await this.prisma.users.findUnique({
          where: { email: userEmail },
        });
      }
      if (!user && empCode) {
        user = await this.prisma.users.findUnique({
          where: { employee_code: empCode },
        });
      }

      // Đảm bảo phòng ban tồn tại để tránh lỗi Foreign Key
      try {
        await this.prisma.teams.upsert({
          where: { name: depName },
          update: {},
          create: {
            name: depName,
            description: `Bộ phận ${depName} (HRM)`,
            created_at: new Date(),
          },
        });
      } catch (e) {}

      // Tự động đồng bộ người dùng từ HRM vào hệ thống (Just-In-Time Provisioning)
      if (!user && (userEmail || empCode || userId)) {
        user = await this.prisma.users.create({
          data: {
            id: userId || undefined,
            employee_code: empCode,
            name: fullName,
            email: userEmail || `${empCode || 'user'}@hrm.local`,
            department: depName,
            position: position,
            avatar: avatar,
            phoneNumber: phone,
            sex: sex,
            password: 'HRM_SSO_USER',
            createAt: new Date(),
            updateAt: new Date(),
          },
        });
        this.logger.log(
          `[HRM SSO] Tự động tạo tài khoản từ HRM: ${user.name} (${user.email})`,
        );
      } else if (user) {
        // Cập nhật thông tin mới nhất từ HRM nếu có thay đổi
        const updates: any = {};
        if (fullName && user.name !== fullName) updates.name = fullName;
        if (depName && user.department !== depName)
          updates.department = depName;
        if (position && user.position !== position) updates.position = position;
        if (avatar && user.avatar !== avatar) updates.avatar = avatar;
        if (phone && user.phoneNumber !== phone) updates.phoneNumber = phone;
        if (empCode && !user.employee_code) updates.employee_code = empCode;

        if (Object.keys(updates).length > 0) {
          updates.updateAt = new Date();
          user = await this.prisma.users.update({
            where: { id: user.id },
            data: updates,
          });
          this.logger.log(
            `[HRM SSO] Đã đồng bộ thông tin mới từ HRM cho: ${user.email}`,
          );
        }
      }

      if (!user) {
        throw new UnauthorizedException(
          'Không tìm thấy thông tin người dùng từ token',
        );
      }

      // Lưu lại token vào bảng tokens nếu chưa có
      try {
        const existingToken = await this.prisma.tokens.findFirst({
          where: { token },
        });
        if (!existingToken) {
          await this.prisma.tokens.create({
            data: { user_id: user.id, token },
          });
        }
      } catch (e) {}

      const [userRoles, userPermissions] = await Promise.all([
        this.rbacService.getUserRoles(user.id),
        this.rbacService.getUserPermissions(user.id),
      ]);

      return {
        token,
        accessToken: token,
        userInfo: {
          id: user.id,
          name: user.name,
          email: user.email,
          department: user.department,
          position: user.position,
          avatar: user.avatar,
          phoneNumber: user.phoneNumber,
          sex: user.sex,
          createdAt: user.createAt,
          updatedAt: user.updateAt,
          roles: userRoles,
          permissions: userPermissions,
        },
      };
    } catch (err: any) {
      throw new UnauthorizedException(
        err.message || 'Token không hợp lệ hoặc đã hết hạn',
      );
    }
  }

  async logout(userId: number) {
    if (!userId) {
      throw new BadRequestException('No user id provided');
    }

    try {
      await this.prisma.tokens.deleteMany({
        where: { user_id: Number(userId) },
      });
      return { result: 'Logout successful' };
    } catch (err: any) {
      return { result: 'Logout completed', error: err.message };
    }
  }

  async refreshToken(refreshToken: string) {
    if (!refreshToken) {
      throw new BadRequestException('Refresh token is required');
    }

    try {
      const decoded: any = this.jwtService.verify(refreshToken);
      const user = await this.prisma.users.findUnique({
        where: { id: Number(decoded.id) },
      });
      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      const payload = {
        id: user.id,
        email: user.email,
        name: user.name,
        department: user.department,
        position: user.position,
        username: user.employee_code || user.id,
      };

      const newAccessToken = this.jwtService.sign(payload);
      return {
        accessToken: newAccessToken,
        token: newAccessToken,
      };
    } catch (err: any) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}
