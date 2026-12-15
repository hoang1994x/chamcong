import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@Controller(['notification', 'notifications'])
@UseGuards(AttendanceAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get(['', '/'])
  @ApiOperation({
    summary: 'Lấy danh sách thông báo của người dùng hiện tại (Web + Mobile)',
  })
  async getAllByUserId(@Req() req: any) {
    return this.notificationsService.getAllByUserId(req.user);
  }

  @Get('status')
  @ApiOperation({
    summary: 'Kiểm tra trạng thái cấu hình FCM Push & thiết bị đã đăng ký',
  })
  async getStatus(@Req() req: any) {
    return this.notificationsService.getNotificationStatus(req.user);
  }

  @Post('register-device')
  @ApiOperation({
    summary: 'Đăng ký FCM/APNs push token cho thiết bị Android / iOS / Web',
  })
  async registerDevice(
    @Req() req: any,
    @Body()
    body: {
      token: string;
      platform?: 'android' | 'ios' | 'web';
      deviceName?: string;
      appVersion?: string;
    },
  ) {
    return this.notificationsService.registerDeviceToken(req.user, body);
  }

  @Delete('unregister-device')
  @ApiOperation({
    summary: 'Hủy đăng ký push token khi người dùng đăng xuất',
  })
  async unregisterDevice(
    @Query('token') queryToken?: string,
    @Body() body?: { token?: string },
  ) {
    return this.notificationsService.unregisterDeviceToken(queryToken || body?.token || '');
  }

  @Post('test-push')
  @ApiOperation({
    summary: 'Gửi thông báo thử nghiệm tới tài khoản & thiết bị đang đăng nhập',
  })
  async sendTestPush(@Req() req: any) {
    return this.notificationsService.sendTestPush(req.user);
  }

  @Put('markreadall')
  @ApiOperation({
    summary: 'Đánh dấu Đã đọc tất cả thông báo của người dùng hiện tại',
  })
  async markAsReadAll(@Req() req: any) {
    return this.notificationsService.markAsReadAllByUserId(req.user);
  }

  @Put('markread/:id')
  @ApiOperation({
    summary: 'Đánh dấu Đã đọc một thông báo cụ thể theo ID',
  })
  @ApiParam({ name: 'id', example: '42', description: 'ID thông báo' })
  async markAsRead(@Param('id') id: string) {
    return this.notificationsService.markAsRead(id);
  }
}
