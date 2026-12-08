import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  Req,
  ParseIntPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from './rbac.guard';
import { RequirePermissions } from './rbac.decorators';
import { RbacService } from './rbac.service';

@ApiTags('RBAC (Roles & Permissions)')
@ApiBearerAuth('JWT-auth')
@Controller('rbac')
@UseGuards(JwtAuthGuard, RbacGuard)
export class RbacController {
  constructor(private readonly rbacService: RbacService) {}

  /**
   * Lấy danh sách quyền và vai trò của chính người dùng hiện tại đang đăng nhập
   */
  @Get('my-permissions')
  @ApiOperation({
    summary: 'Lấy danh sách Vai trò (Roles) và Quyền hạn (Permissions) của người dùng hiện tại',
  })
  async getMyPermissions(@Req() req: any) {
    const user: any = req.user;
    const userId = Number(user.id);
    const [permissions, roles] = await Promise.all([
      this.rbacService.getUserPermissions(userId),
      this.rbacService.getUserRoles(userId),
    ]);
    return {
      userId,
      roles,
      permissions,
    };
  }

  /**
   * Lấy toàn bộ danh mục quyền (nhóm theo từng module/chức năng)
   */
  @Get('permissions')
  @RequirePermissions('rbac:view')
  @ApiOperation({
    summary: 'Lấy toàn bộ danh mục quyền hệ thống (nhóm theo từng phân hệ)',
  })
  async getAllPermissions() {
    return this.rbacService.getAllPermissions();
  }

  /**
   * Lấy danh sách tất cả vai trò (Roles) trong hệ thống
   */
  @Get('roles')
  @RequirePermissions('rbac:view')
  @ApiOperation({
    summary: 'Lấy danh sách tất cả các Vai trò (Roles) trong hệ thống kèm số lượng nhân sự',
  })
  async getAllRoles() {
    return this.rbacService.getAllRoles();
  }

  /**
   * Lấy thông tin chi tiết một vai trò
   */
  @Get('roles/:id')
  @RequirePermissions('rbac:view')
  @ApiOperation({ summary: 'Xem chi tiết một Vai trò và các quyền thuộc vai trò đó' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  async getRoleById(@Param('id', ParseIntPipe) id: number) {
    return this.rbacService.getRoleById(id);
  }

  /**
   * Tạo vai trò mới
   */
  @Post('roles')
  @RequirePermissions('rbac:manage')
  @ApiOperation({ summary: 'Tạo mới một Vai trò tùy chỉnh và gán danh sách quyền' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['code', 'name'],
      properties: {
        code: { type: 'string', example: 'ACCOUNTANT_LEAD' },
        name: { type: 'string', example: 'Kế toán tổng hợp' },
        description: {
          type: 'string',
          example: 'Phụ trách kiểm tra chứng từ và phê duyệt thanh toán',
        },
        permissionIds: {
          type: 'array',
          items: { type: 'number' },
          example: [1, 2, 5, 8],
        },
      },
    },
  })
  async createRole(@Body() body: any) {
    return this.rbacService.createRole(body);
  }

  /**
   * Cập nhật thông tin và danh sách quyền của một vai trò
   */
  @Put('roles/:id')
  @RequirePermissions('rbac:manage')
  @ApiOperation({
    summary: 'Cập nhật tên, mô tả và danh sách quyền của một Vai trò',
  })
  @ApiParam({ name: 'id', type: Number, example: 2 })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'Kế toán trưởng' },
        description: { type: 'string', example: 'Quản lý toàn bộ nghiệp vụ kế toán' },
        permissionIds: {
          type: 'array',
          items: { type: 'number' },
          example: [1, 2, 3, 4, 5],
        },
      },
    },
  })
  async updateRole(@Param('id', ParseIntPipe) id: number, @Body() body: any) {
    return this.rbacService.updateRole(id, body);
  }

  /**
   * Xóa vai trò tùy biến (không cho phép xóa vai trò hệ thống)
   */
  @Delete('roles/:id')
  @RequirePermissions('rbac:manage')
  @ApiOperation({
    summary: 'Xóa một Vai trò tùy biến (không cho phép xóa các vai trò mặc định của hệ thống)',
  })
  @ApiParam({ name: 'id', type: Number, example: 5 })
  async deleteRole(@Param('id', ParseIntPipe) id: number) {
    return this.rbacService.deleteRole(id);
  }

  /**
   * Lấy ma trận phân quyền chi tiết của 1 nhân sự cụ thể
   */
  @Get('users/:userId/permissions')
  @RequirePermissions('rbac:view')
  @ApiOperation({
    summary: 'Xem ma trận phân quyền chi tiết (Vai trò + Quyền cộng thêm/tước bỏ riêng) của 1 nhân sự',
  })
  @ApiParam({ name: 'userId', type: Number, example: 10 })
  async getUserPermissions(@Param('userId', ParseIntPipe) userId: number) {
    return this.rbacService.getUserPermissionDetails(userId);
  }

  /**
   * Gán vai trò (Roles) cho một nhân sự
   */
  @Post('users/:userId/roles')
  @RequirePermissions('rbac:manage')
  @ApiOperation({ summary: 'Gán danh sách Vai trò (Roles) cho một nhân sự' })
  @ApiParam({ name: 'userId', type: Number, example: 10 })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['roleIds'],
      properties: {
        roleIds: {
          type: 'array',
          items: { type: 'number' },
          example: [2, 3],
        },
      },
    },
  })
  async assignRolesToUser(
    @Param('userId', ParseIntPipe) userId: number,
    @Body('roleIds') roleIds: number[],
  ) {
    return this.rbacService.assignRolesToUser(userId, roleIds);
  }

  /**
   * Phân quyền trực tiếp theo từng chức năng cho một nhân sự cụ thể
   * (Cấp thêm quyền vượt vai trò hoặc tước bỏ quyền riêng)
   */
  @Post('users/:userId/permissions')
  @RequirePermissions('rbac:manage')
  @ApiOperation({
    summary:
      'Ghi đè quyền hạn trực tiếp cho một nhân sự (Cấp thêm quyền isGranted=true hoặc tước quyền isGranted=false)',
  })
  @ApiParam({ name: 'userId', type: Number, example: 10 })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['permissions'],
      properties: {
        permissions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              permissionId: { type: 'number', example: 12 },
              isGranted: { type: 'boolean', example: true },
            },
          },
        },
      },
    },
  })
  async assignPermissionsToUser(
    @Param('userId', ParseIntPipe) userId: number,
    @Body('permissions')
    permissions: Array<{ permissionId: number; isGranted: boolean }>,
  ) {
    return this.rbacService.assignPermissionsToUser(userId, permissions);
  }
}
