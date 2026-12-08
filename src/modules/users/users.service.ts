import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../database/prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbacService: RbacService,
  ) {}

  async getAll() {
    const users = await this.prisma.users.findMany({
      select: {
        id: true,
        employee_code: true,
        name: true,
        department: true,
        position: true,
        email: true,
        avatar: true,
        phoneNumber: true,
        sex: true,
        createAt: true,
        updateAt: true,
        user_managers: true,
      },
    });
    const mapped = users.map((u) => ({
      ...u,
      managedUsers: u.user_managers,
    }));
    return { result: mapped, data: mapped };
  }

  async getById(id: number | string) {
    const numId = Number(id);
    if (!id || Number.isNaN(numId)) {
      throw new BadRequestException('Invalid user ID provided');
    }
    const user = await this.prisma.users.findUnique({
      where: { id: numId },
      include: {
        teams_users_departmentToteams: true,
      },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    const { password, ...safeUser } = user;
    const res = {
      ...safeUser,
      position: safeUser.position || 'Nhân viên',
      team: user.teams_users_departmentToteams,
    };
    return { result: res, data: res, ...res };
  }

  async getMe(currentUser: any) {
    if (!currentUser) {
      throw new NotFoundException('User not authenticated');
    }

    let user: any = null;
    if (currentUser.id) {
      user = await this.prisma.users.findUnique({
        where: { id: Number(currentUser.id) },
        include: { teams_users_departmentToteams: true },
      });
    }

    if (!user && currentUser.email) {
      user = await this.prisma.users.findUnique({
        where: { email: currentUser.email },
        include: { teams_users_departmentToteams: true },
      });
    }

    // Nếu là nhân viên HRM đăng nhập lần đầu tiên qua SSO
    if (!user && (currentUser.id || currentUser.email)) {
      const depName =
        currentUser.department || process.env.DEFAULT_DEPARTMENT || 'Tổ chức ';
      try {
        await this.prisma.teams.upsert({
          where: { name: depName },
          update: {},
          create: { name: depName, description: `Bộ phận ${depName}` },
        });
      } catch {}

      user = await this.prisma.users.create({
        data: {
          id: currentUser.id ? Number(currentUser.id) : undefined,
          employee_code:
            currentUser.username || currentUser.employee_code || null,
          name:
            currentUser.name ||
            currentUser.fullName ||
            currentUser.email?.split('@')[0] ||
            'HRM User',
          email: currentUser.email || `user_${currentUser.id}@hrm.local`,
          department: depName,
          position: currentUser.position || 'NV',
          avatar: currentUser.avatar || null,
          password: process.env.DEFAULT_USER_PASSWORD || 'HRM_SSO_USER',
          createAt: new Date(),
          updateAt: new Date(),
        },
        include: { teams_users_departmentToteams: true },
      });
    }

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [userRoles, userPermissions] = await Promise.all([
      this.rbacService.getUserRoles(user.id),
      this.rbacService.getUserPermissions(user.id),
    ]);

    const { password, ...safeUser } = user;
    const res = {
      ...safeUser,
      position: safeUser.position || 'Nhân viên',
      team: user.teams_users_departmentToteams,
    };

    return {
      result: res,
      data: res,
      ...res,
      roles: userRoles,
      permissions: userPermissions,
    };
  }

  async createOne(body: any) {
    if (!body || Object.keys(body).length === 0) {
      throw new BadRequestException('Invalid input data');
    }
    const managers = body.managers || [];
    const { managers: _, ...userData } = body;

    const user = await this.prisma.users.create({
      data: {
        employee_code: userData.employee_code || null,
        name: userData.name,
        department: userData.department,
        position: userData.position,
        email: userData.email,
        avatar: userData.avatar || null,
        phoneNumber: userData.phoneNumber || null,
        password: userData.password,
        sex: userData.sex || null,
        createAt: new Date(),
        updateAt: new Date(),
      },
    });

    if (managers && managers.length > 0) {
      await this.prisma.user_managers.createMany({
        data: managers.map((manager: any) => ({
          user_id: user.id,
          manager_id: Number(manager.user_id),
          level: Number(manager.level || 1),
        })),
        skipDuplicates: true,
      });
    }

    const { password, ...safeUser } = user;
    return { result: safeUser };
  }

  async updateOne(userId: number | string, updateData: any) {
    const uid = Number(userId);
    const existing = await this.prisma.users.findUnique({ where: { id: uid } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const { id, managers, ...validData } = updateData;
    const updatedUser = await this.prisma.users.update({
      where: { id: uid },
      data: {
        ...validData,
        updateAt: new Date(),
      },
    });

    const { password, ...safeUser } = updatedUser;
    return { result: safeUser };
  }

  async updateAvatar(userId: number | string, avatarPath: string) {
    const uid = Number(userId);
    const existing = await this.prisma.users.findUnique({ where: { id: uid } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    await this.prisma.users.update({
      where: { id: uid },
      data: { avatar: avatarPath, updateAt: new Date() },
    });
    return { result: 'Avatar updated successfully', avatarPath };
  }

  async updatePassword(
    id: number | string,
    password: string,
    newPassword: string,
  ) {
    if (!id || !password || !newPassword) {
      throw new BadRequestException('Vui lòng cung cấp đầy đủ thông tin');
    }

    const uid = Number(id);
    const user = await this.prisma.users.findUnique({ where: { id: uid } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    // Kiểm tra mật khẩu cũ (hỗ trợ cả plain text lẫn bcrypt)
    let isMatch = user.password === password;
    if (!isMatch) {
      try {
        isMatch = await bcrypt.compare(password, user.password);
      } catch {
        isMatch = false;
      }
    }

    if (!isMatch) {
      throw new UnauthorizedException('Mật khẩu hiện tại không chính xác');
    }

    if (newPassword.length < 6) {
      throw new BadRequestException('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    if (newPassword === password) {
      throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    }

    // Cập nhật mật khẩu mới (mã hóa bcrypt)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await this.prisma.users.update({
      where: { id: uid },
      data: { password: hashedPassword, updateAt: new Date() },
    });

    return {
      result: 'Password updated successfully',
      message: 'Đổi mật khẩu thành công',
    };
  }
}
