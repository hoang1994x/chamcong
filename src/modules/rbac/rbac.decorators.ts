import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'required_permissions';
export const ROLES_KEY = 'required_roles';

/**
 * Decorator yêu cầu người dùng phải có các quyền hạn cụ thể
 * Ví dụ: @RequirePermissions('request:delete')
 */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/**
 * Decorator yêu cầu người dùng phải có các vai trò cụ thể
 * Ví dụ: @RequireRoles('ADMIN', 'BGD')
 */
export const RequireRoles = (...roles: string[]) =>
  SetMetadata(ROLES_KEY, roles);
