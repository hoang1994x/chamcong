import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { SyncService } from './sync.service';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiBody,
  ApiSecurity,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RbacGuard } from '../rbac/rbac.guard';
import { RequirePermissions } from '../rbac/rbac.decorators';

import { Logger } from '@nestjs/common';
const moduleLogger = new Logger('SyncController');

@ApiTags('HRM Data Sync')
@Controller('sync')
export class SyncController {
  constructor(private readonly syncService: SyncService) {}

  private verifyWebhookSecret(headers: any) {
    const secret = headers['x-sync-secret'] || headers['x-api-key'];
    const expectedSecret =
      process.env.SYNC_SECRET_KEY || 'dkpharma_sync_secret_key_2026';
    if (
      process.env.NODE_ENV === 'production' &&
      (!process.env.SYNC_SECRET_KEY ||
        process.env.SYNC_SECRET_KEY.includes('default'))
    ) {
      moduleLogger.warn(
        '⚠️ [Security Warning] SYNC_SECRET_KEY is not configured securely for production!',
      );
    }
    if (!secret || secret !== expectedSecret) {
      throw new UnauthorizedException(
        'Khóa bí mật Webhook (x-sync-secret) không hợp lệ',
      );
    }
  }

  /**
   * Endpoint nhận Webhook / Dữ liệu đẩy (Push) danh sách nhân sự từ HRM
   */
  @Post(['users', 'users/'])
  @ApiSecurity('HRM-Webhook-Secret')
  @ApiOperation({
    summary: 'Webhook nhận dữ liệu đồng bộ danh sách Nhân sự đẩy từ HRM (Push)',
    description:
      'Yêu cầu truyền header `x-sync-secret` trùng với `SYNC_SECRET_KEY` của hệ thống.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        users: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              email: { type: 'string', example: 'nhanvien@dkpharma.vn' },
              userName: { type: 'string', example: 'Trần Thị B' },
              department: { type: 'string', example: 'HC' },
              position: { type: 'string', example: 'Chuyên viên' },
              phoneNumber: { type: 'string', example: '0912345678' },
            },
          },
        },
      },
    },
  })
  async syncUsers(@Body() body: any, @Headers() headers: any) {
    this.verifyWebhookSecret(headers);
    return this.syncService.syncUsers(body);
  }

  /**
   * Endpoint nhận Webhook / Dữ liệu đẩy (Push) danh sách phòng ban từ HRM
   */
  @Post(['departments', 'departments/'])
  @ApiSecurity('HRM-Webhook-Secret')
  @ApiOperation({
    summary:
      'Webhook nhận dữ liệu đồng bộ danh sách Phòng ban đẩy từ HRM (Push)',
    description:
      'Yêu cầu truyền header `x-sync-secret` trùng với `SYNC_SECRET_KEY` của hệ thống.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        departments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'HC' },
              leaderEmail: { type: 'string', example: 'truongphong@dkpharma.vn' },
            },
          },
        },
      },
    },
  })
  async syncDepartments(@Body() body: any, @Headers() headers: any) {
    this.verifyWebhookSecret(headers);
    return this.syncService.syncDepartments(body);
  }

  /**
   * Chủ động kéo (pull) toàn bộ dữ liệu từ hệ thống HRM về DK Request
   */
  @Post('hrm/pull')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RbacGuard)
  @RequirePermissions('sync:manage')
  @ApiOperation({
    summary:
      'Chủ động kéo (Pull) toàn bộ dữ liệu Nhân sự & Phòng ban từ hệ thống HRM về DK Request',
  })
  async pullFromHrm() {
    return this.syncService.pullFromHrm();
  }

  /**
   * Kiểm tra trạng thái cấu hình và lịch sử đồng bộ HRM
   */
  @Get('hrm/status')
  @ApiBearerAuth('JWT-auth')
  @UseGuards(JwtAuthGuard, RbacGuard)
  @RequirePermissions('sync:manage')
  @ApiOperation({
    summary: 'Kiểm tra trạng thái kết nối và lịch sử đồng bộ dữ liệu HRM',
  })
  async getHrmSyncStatus() {
    return this.syncService.getHrmSyncStatus();
  }
}
