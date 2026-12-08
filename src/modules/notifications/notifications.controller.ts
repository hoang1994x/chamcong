import { Controller, Get, Put, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard, CurrentUser } from '../auth/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth('JWT-auth')
@Controller(['notification', 'notifications'])
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get(['', '/'])
  @ApiOperation({
    summary: 'Lấy danh sách thông báo của người dùng hiện tại',
  })
  async getAllByUserId(@CurrentUser() user: any) {
    return this.notificationsService.getAllByUserId(user);
  }

  @Put('markreadall')
  @ApiOperation({
    summary: 'Đánh dấu Đã đọc tất cả thông báo của người dùng hiện tại',
  })
  async markAsReadAll(@CurrentUser() user: any) {
    return this.notificationsService.markAsReadAllByUserId(user);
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
