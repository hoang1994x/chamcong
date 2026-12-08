import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RbacService } from './rbac.service';
import { PERMISSIONS_KEY, ROLES_KEY } from './rbac.decorators';
import { SYSTEM_ROLES } from './rbac.constants';

@Injectable()
export class RbacGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly rbacService: RbacService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Nếu endpoint không yêu cầu role hay permission đặc biệt thì cho qua
    if (!requiredPermissions && !requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user || request.auth;

    if (!user || !user.id) {
      throw new UnauthorizedException(
        'Người dùng chưa được xác thực danh tính',
      );
    }

    // Lấy danh sách quyền và vai trò thực tế của user
    const [userPermissions, userRoles] = await Promise.all([
      this.rbacService.getUserPermissions(Number(user.id)),
      this.rbacService.getUserRoles(Number(user.id)),
    ]);

    // Gán vào request để các controller phía sau có thể dùng ngay
    request.user.permissions = userPermissions;
    request.user.roles = userRoles;
    if (request.auth) {
      request.auth.permissions = userPermissions;
      request.auth.roles = userRoles;
    }

    // Nếu người dùng có vai trò ADMIN thì vượt qua mọi kiểm tra
    if (userRoles.includes(SYSTEM_ROLES.ADMIN)) {
      return true;
    }

    // 1. Kiểm tra Roles nếu có yêu cầu
    if (requiredRoles && requiredRoles.length > 0) {
      const hasRequiredRole = requiredRoles.some((role) =>
        userRoles.includes(role),
      );
      if (!hasRequiredRole) {
        throw new ForbiddenException({
          error: 'Truy cập bị từ chối',
          message: 'Bạn không có vai trò phù hợp để thực hiện hành động này',
          requiredRoles,
        });
      }
    }

    // 2. Kiểm tra Permissions nếu có yêu cầu
    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasAllRequiredPerms = requiredPermissions.every((perm) =>
        userPermissions.includes(perm),
      );
      if (!hasAllRequiredPerms) {
        throw new ForbiddenException({
          error: 'Truy cập bị từ chối',
          message:
            'Bạn không có đủ quyền hạn chức năng để thực hiện hành động này',
          requiredPermissions,
        });
      }
    }

    return true;
  }
}
