import { Controller, Get, Query, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { AuditService, QueryAuditLogsDto } from './audit.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';

@ApiTags('Audit Logs')
@ApiBearerAuth('JWT-auth')
@Controller(['audit-logs', 'audit'])
@UseGuards(JwtAuthGuard, RbacGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get(['', '/'])
  @ApiOperation({
    summary: 'Lấy danh sách nhật ký kiểm toán hệ thống (có phân trang & bộ lọc)',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'entity_type',
    required: false,
    description: 'Loại đối tượng: REQUEST, WORKFLOW, RBAC, USER, AUTH...',
  })
  @ApiQuery({
    name: 'entity_id',
    required: false,
    description: 'ID đối tượng cụ thể',
  })
  @ApiQuery({ name: 'user_id', required: false, type: Number })
  @ApiQuery({
    name: 'action',
    required: false,
    description: 'Mã hành động: CREATE_REQUEST, APPROVE_REQUEST, USER_LOGIN...',
  })
  async getAuditLogs(@Query() query: QueryAuditLogsDto) {
    return this.auditService.getLogs(query);
  }

  @Get('entity/:entityType/:entityId')
  @ApiOperation({
    summary:
      'Xem lịch sử kiểm toán chi tiết của một đối tượng (VD: REQUEST #15)',
  })
  @ApiParam({ name: 'entityType', example: 'REQUEST' })
  @ApiParam({ name: 'entityId', example: '15' })
  async getEntityHistory(
    @Param('entityType') entityType: string,
    @Param('entityId') entityId: string,
  ) {
    return this.auditService.getEntityHistory(entityType, entityId);
  }
}
