import {
  Injectable,
  Logger,
  OnModuleInit,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma/prisma.service';
import {
  PERMISSION_DEFINITIONS,
  INITIAL_ROLES,
  SYSTEM_ROLES,
} from './rbac.constants';

@Injectable()
export class RbacService implements OnModuleInit {
  private readonly logger = new Logger(RbacService.name);

  // Bộ nhớ đệm ngắn hạn cho quyền của user (xóa cache khi có thay đổi quyền)
  private userPermissionsCache = new Map<
    number,
    { permissions: string[]; roles: string[]; timestamp: number }
  >();
  private readonly CACHE_TTL_MS = 60 * 1000; // 1 phút

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    try {
      await this.initDefaultRbacData();
    } catch (err: any) {
      this.logger.error(`Error initializing RBAC data: ${err.message || err}`);
    }
  }

  /**
   * Khởi tạo và đồng bộ dữ liệu RBAC mặc định vào Database
   */
  async initDefaultRbacData() {
    this.logger.log(
      'Checking and synchronizing RBAC permissions and default roles...',
    );

    // 1. Đồng bộ Permissions
    for (const def of PERMISSION_DEFINITIONS) {
      await this.prisma.permissions.upsert({
        where: { code: def.code },
        update: {
          name: def.name,
          module: def.module,
          description: def.description,
          updatedAt: new Date(),
        },
        create: {
          code: def.code,
          name: def.name,
          module: def.module,
          description: def.description,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      });
    }

    // Nạp lại tất cả permissions từ DB để lấy ID
    const allDbPermissions = await this.prisma.permissions.findMany();
    const permMapByCode = new Map<string, number>();
    for (const p of allDbPermissions) {
      permMapByCode.set(p.code, p.id);
    }

    // 2. Đồng bộ Roles và RolePermissions
    for (const roleDef of INITIAL_ROLES) {
      let role = await this.prisma.roles.findUnique({
        where: { code: roleDef.code },
      });
      if (!role) {
        role = await this.prisma.roles.create({
          data: {
            code: roleDef.code,
            name: roleDef.name,
            description: roleDef.description,
            is_system: roleDef.is_system,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
        this.logger.log(`[RBAC Init] Created system role: ${roleDef.code}`);
      }

      // Gán permissions cho Role
      const targetPermissionIds = roleDef.permissions
        .map((code) => permMapByCode.get(code))
        .filter((id): id is number => typeof id === 'number');

      for (const permId of targetPermissionIds) {
        const linkExists = await this.prisma.role_permissions.findFirst({
          where: { role_id: role.id, permission_id: permId },
        });
        if (!linkExists) {
          await this.prisma.role_permissions.create({
            data: {
              role_id: role.id,
              permission_id: permId,
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          });
        }
      }
    }

    // 3. Tự động gán Role ban đầu cho các User chưa có Role
    await this.autoAssignDefaultRolesToUsers();
    this.clearCache();
    this.logger.log('RBAC initialization completed successfully.');
  }

  /**
   * Tự động suy luận và gán vai trò ban đầu cho các User chưa được phân quyền
   */
  private async autoAssignDefaultRolesToUsers() {
    const usersWithoutRole = await this.prisma.users.findMany({
      where: {
        user_roles: {
          none: {},
        },
      },
    });

    const rolesList = await this.prisma.roles.findMany();
    const roleMap = new Map<string, any>();
    for (const r of rolesList) {
      roleMap.set(r.code, r);
    }

    const adminRole = roleMap.get(SYSTEM_ROLES.ADMIN);
    const bgdRole = roleMap.get(SYSTEM_ROLES.BGD);
    const leaderRole = roleMap.get(SYSTEM_ROLES.LEADER);
    const staffRole = roleMap.get(SYSTEM_ROLES.STAFF);
    const accountingRole = roleMap.get(SYSTEM_ROLES.SPECIALIST_ACCOUNTING);
    const hrRole = roleMap.get(SYSTEM_ROLES.SPECIALIST_HR);
    const adminSpecRole = roleMap.get(SYSTEM_ROLES.SPECIALIST_ADMIN);

    for (const user of usersWithoutRole) {
      const rolesToAssign: number[] = [];
      const dept = (user.department || '').toLowerCase();
      const pos = (user.position || '').toLowerCase();

      // Quyền Admin cho User đầu tiên
      if (user.id === 1) {
        if (adminRole) rolesToAssign.push(adminRole.id);
      }

      // Ban Giám Đốc
      if (
        dept.includes('giám đốc') ||
        dept.includes('bgd') ||
        pos.includes('ceo') ||
        pos.includes('giám đốc')
      ) {
        if (bgdRole) rolesToAssign.push(bgdRole.id);
      }
      // Trưởng phòng
      else if (
        pos.includes('trưởng phòng') ||
        pos === 'tp' ||
        pos.includes('phó giám đốc')
      ) {
        if (leaderRole) rolesToAssign.push(leaderRole.id);
      }
      // Nhân viên thông thường
      else {
        if (staffRole) rolesToAssign.push(staffRole.id);
      }

      // Gán thêm vai trò chuyên viên theo mảng nếu thuộc phòng ban chuyên môn
      if (dept.includes('kế toán') || dept.includes('tài chính')) {
        if (accountingRole && !rolesToAssign.includes(accountingRole.id)) {
          rolesToAssign.push(accountingRole.id);
        }
      } else if (dept.includes('tổ chức') || dept.includes('nhân sự')) {
        if (hrRole && !rolesToAssign.includes(hrRole.id)) {
          rolesToAssign.push(hrRole.id);
        }
      } else if (dept.includes('hành chính')) {
        if (adminSpecRole && !rolesToAssign.includes(adminSpecRole.id)) {
          rolesToAssign.push(adminSpecRole.id);
        }
      }

      for (const roleId of rolesToAssign) {
        await this.prisma.user_roles.create({
          data: {
            user_id: user.id,
            role_id: roleId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      }
    }
  }

  /**
   * Xóa bộ nhớ đệm quyền
   */
  clearCache(userId?: number) {
    if (userId) {
      this.userPermissionsCache.delete(userId);
    } else {
      this.userPermissionsCache.clear();
    }
  }

  /**
   * Lấy danh sách các mã quyền (Permission Codes) của một người dùng
   * Bao gồm quyền từ Vai trò (Roles) + Quyền tùy biến trực tiếp cho cá nhân (UserPermissions)
   */
  async getUserPermissions(userId: number): Promise<string[]> {
    if (!userId) return [];

    const now = Date.now();
    const cached = this.userPermissionsCache.get(userId);
    if (cached && now - cached.timestamp < this.CACHE_TTL_MS) {
      return cached.permissions;
    }

    // 1. Lấy thông tin user kèm Roles và Permissions của Role
    const userRoles = await this.prisma.user_roles.findMany({
      where: { user_id: userId },
      include: {
        roles: {
          include: {
            role_permissions: {
              include: {
                permissions: {
                  select: { code: true },
                },
              },
            },
          },
        },
      },
    });

    const permissionSet = new Set<string>();
    const roleCodes: string[] = [];

    // Nếu user có vai trò ADMIN, cấp toàn bộ quyền
    let isAdmin = false;
    for (const ur of userRoles) {
      const r = ur.roles;
      if (!r) continue;
      roleCodes.push(r.code);
      if (r.code === SYSTEM_ROLES.ADMIN) {
        isAdmin = true;
      }
      for (const rp of r.role_permissions || []) {
        if (rp.permissions?.code) {
          permissionSet.add(rp.permissions.code);
        }
      }
    }

    if (isAdmin) {
      const allPerms = await this.prisma.permissions.findMany({
        select: { code: true },
      });
      for (const p of allPerms) {
        permissionSet.add(p.code);
      }
    }

    // 2. Áp dụng quyền tùy biến trực tiếp của từng cá nhân (UserPermissions)
    const customUserPerms = await this.prisma.user_permissions.findMany({
      where: { user_id: userId },
      include: {
        permissions: {
          select: { code: true },
        },
      },
    });

    for (const up of customUserPerms) {
      const permCode = up.permissions?.code;
      if (permCode) {
        if (up.is_granted === true) {
          permissionSet.add(permCode); // Cấp thêm
        } else {
          permissionSet.delete(permCode); // Tước bỏ riêng
        }
      }
    }

    const finalPermissions = Array.from(permissionSet);
    this.userPermissionsCache.set(userId, {
      permissions: finalPermissions,
      roles: roleCodes,
      timestamp: now,
    });

    return finalPermissions;
  }

  /**
   * Lấy danh sách mã vai trò (Role Codes) của một người dùng
   */
  async getUserRoles(userId: number): Promise<string[]> {
    if (!userId) return [];
    const cached = this.userPermissionsCache.get(userId);
    if (cached) {
      return cached.roles;
    }
    // Nạp lại nếu chưa có trong cache
    await this.getUserPermissions(userId);
    return this.userPermissionsCache.get(userId)?.roles || [];
  }

  /**
   * Kiểm tra xem người dùng có ít nhất một trong các quyền yêu cầu hay không
   */
  async hasPermission(
    userId: number,
    requiredPermission: string,
  ): Promise<boolean> {
    const userPermissions = await this.getUserPermissions(userId);
    return userPermissions.includes(requiredPermission);
  }

  /**
   * Kiểm tra xem người dùng có đủ toàn bộ các quyền yêu cầu hay không
   */
  async hasAllPermissions(
    userId: number,
    requiredPermissions: string[],
  ): Promise<boolean> {
    const userPermissions = await this.getUserPermissions(userId);
    return requiredPermissions.every((perm) => userPermissions.includes(perm));
  }

  /**
   * Lấy chi tiết toàn bộ phân quyền của một người dùng (dành cho màn hình Admin)
   */
  async getUserPermissionDetails(userId: number) {
    const user = await this.prisma.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        department: true,
        position: true,
        employee_code: true,
        user_roles: {
          include: {
            roles: {
              include: {
                role_permissions: {
                  include: {
                    permissions: true,
                  },
                },
              },
            },
          },
        },
        user_permissions: {
          include: {
            permissions: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    const activePermissions = await this.getUserPermissions(userId);
    const activeRoles = await this.getUserRoles(userId);

    const roles = (user.user_roles || []).map((ur) => ({
      ...ur.roles,
      permissions:
        ur.roles?.role_permissions?.map((rp) => rp.permissions) || [],
    }));

    const customPermissions = (user.user_permissions || []).map((up) => ({
      id: up.id,
      user_id: up.user_id,
      permission_id: up.permission_id,
      is_granted: up.is_granted,
      permission: up.permissions,
    }));

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        department: user.department,
        position: user.position,
        employee_code: user.employee_code,
      },
      roles,
      activeRoleCodes: activeRoles,
      customPermissions,
      effectivePermissions: activePermissions,
    };
  }

  /**
   * Gán danh sách vai trò cho một nhân sự
   */
  async assignRolesToUser(userId: number, roleIds: number[]) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    await this.prisma.user_roles.deleteMany({ where: { user_id: userId } });

    if (Array.isArray(roleIds) && roleIds.length > 0) {
      const records = roleIds.map((roleId) => ({
        user_id: userId,
        role_id: Number(roleId),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      await this.prisma.user_roles.createMany({
        data: records,
        skipDuplicates: true,
      });
    }

    this.clearCache(userId);
    return this.getUserPermissionDetails(userId);
  }

  /**
   * Phân quyền riêng / Tùy biến quyền cho từng nhân viên (User-level overrides)
   */
  async assignPermissionsToUser(
    userId: number,
    permissionsData: Array<{ permissionId: number; isGranted: boolean }>,
  ) {
    const user = await this.prisma.users.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    await this.prisma.user_permissions.deleteMany({
      where: { user_id: userId },
    });

    if (Array.isArray(permissionsData) && permissionsData.length > 0) {
      const records = permissionsData.map((item) => ({
        user_id: userId,
        permission_id: Number(item.permissionId),
        is_granted: item.isGranted !== false,
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      await this.prisma.user_permissions.createMany({
        data: records,
        skipDuplicates: true,
      });
    }

    this.clearCache(userId);
    return this.getUserPermissionDetails(userId);
  }

  // --- CRUD Danh mục Vai trò & Quyền hạn ---

  async getAllRoles() {
    const roles = await this.prisma.roles.findMany({
      include: {
        role_permissions: {
          include: {
            permissions: true,
          },
        },
      },
      orderBy: { id: 'asc' },
    });

    return roles.map((r) => ({
      ...r,
      permissions: (r.role_permissions || []).map((rp) => rp.permissions),
    }));
  }

  async getRoleById(id: number) {
    const role = await this.prisma.roles.findUnique({
      where: { id: Number(id) },
      include: {
        role_permissions: {
          include: {
            permissions: true,
          },
        },
      },
    });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');
    return {
      ...role,
      permissions: (role.role_permissions || []).map((rp) => rp.permissions),
    };
  }

  async createRole(data: {
    code: string;
    name: string;
    description?: string;
    permissionIds?: number[];
  }) {
    const existing = await this.prisma.roles.findUnique({
      where: { code: data.code.toUpperCase().trim() },
    });
    if (existing) {
      throw new BadRequestException(`Mã vai trò ${data.code} đã tồn tại`);
    }

    const newRole = await this.prisma.roles.create({
      data: {
        code: data.code.toUpperCase().trim(),
        name: data.name.trim(),
        description: data.description || null,
        is_system: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    if (Array.isArray(data.permissionIds) && data.permissionIds.length > 0) {
      const links = data.permissionIds.map((pId) => ({
        role_id: newRole.id,
        permission_id: Number(pId),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      await this.prisma.role_permissions.createMany({
        data: links,
        skipDuplicates: true,
      });
    }

    this.clearCache();
    return this.getRoleById(newRole.id);
  }

  async updateRole(
    id: number,
    data: { name?: string; description?: string; permissionIds?: number[] },
  ) {
    const roleId = Number(id);
    const role = await this.prisma.roles.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');

    const updateData: any = { updatedAt: new Date() };
    if (data.name) updateData.name = data.name.trim();
    if (data.description !== undefined)
      updateData.description = data.description;

    await this.prisma.roles.update({
      where: { id: roleId },
      data: updateData,
    });

    if (Array.isArray(data.permissionIds)) {
      await this.prisma.role_permissions.deleteMany({
        where: { role_id: roleId },
      });
      const links = data.permissionIds.map((pId) => ({
        role_id: roleId,
        permission_id: Number(pId),
        createdAt: new Date(),
        updatedAt: new Date(),
      }));
      await this.prisma.role_permissions.createMany({
        data: links,
        skipDuplicates: true,
      });
    }

    this.clearCache();
    return this.getRoleById(roleId);
  }

  async deleteRole(id: number) {
    const roleId = Number(id);
    const role = await this.prisma.roles.findUnique({ where: { id: roleId } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');
    if (role.is_system) {
      throw new BadRequestException(
        'Không được phép xóa vai trò hệ thống mặc định',
      );
    }

    await this.prisma.role_permissions.deleteMany({
      where: { role_id: roleId },
    });
    await this.prisma.user_roles.deleteMany({ where: { role_id: roleId } });
    await this.prisma.roles.delete({ where: { id: roleId } });

    this.clearCache();
    return { message: 'Đã xóa vai trò thành công', id: roleId };
  }

  async getAllPermissions() {
    const all = await this.prisma.permissions.findMany({
      orderBy: [{ module: 'asc' }, { id: 'asc' }],
    });
    // Nhóm theo module để Client dễ hiển thị theo nhóm chức năng
    const grouped: Record<string, any[]> = {};
    for (const p of all) {
      if (!grouped[p.module]) {
        grouped[p.module] = [];
      }
      grouped[p.module].push(p);
    }
    return {
      all,
      grouped,
    };
  }
}
