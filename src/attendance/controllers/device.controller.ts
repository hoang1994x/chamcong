import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { SyncAttendanceDto } from '../dto/sync-attendance.dto';
import { AttendanceAutoSyncService } from '../services/attendance-auto-sync.service';
import { AttendanceDailyFullSyncService } from '../services/attendance-daily-full-sync.service';
import { AttendanceRealtimeSyncService } from '../services/attendance-realtime-sync.service';
import { AttendanceSyncService } from '../services/attendance-sync.service';
import { HrmIntegrationService } from '../../hrm/services/hrm-integration.service';

@ApiTags('Devices')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('devices')
export class DeviceController {
  constructor(
    private readonly attendanceSyncService: AttendanceSyncService,
    private readonly attendanceAutoSyncService: AttendanceAutoSyncService,
    private readonly attendanceRealtimeSyncService: AttendanceRealtimeSyncService,
    private readonly attendanceDailyFullSyncService: AttendanceDailyFullSyncService,
    private readonly hrmIntegrationService: HrmIntegrationService,
  ) {}

  @Get(['status', 'default'])
  @ApiOperation({
    summary: 'Kiểm tra trạng thái kết nối máy chấm công',
    description: 'Ping thử kết nối TCP/IP tới máy Ronald Jack 9300 Pro Wifi',
  })
  @ApiResponse({ status: 200, description: 'Trạng thái Online / Offline' })
  async getStatus() {
    return this.attendanceSyncService.checkDefaultDevice();
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Kích hoạt đồng bộ log từ máy chấm công',
    description: 'Kết nối máy và kéo các bản ghi quẹt thẻ mới nhất về cơ sở dữ liệu MySQL',
  })
  @ApiResponse({ status: 200, description: 'Kết quả số lượng bản ghi lấy được và ghi mới' })
  async sync(@Body() dto: SyncAttendanceDto) {
    return this.attendanceSyncService.sync(dto.device);
  }

  @Post('sync-users')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Kéo danh sách nhân viên từ máy chấm công và log quẹt thẻ',
    description:
      'Kết nối máy chấm công để lấy danh sách user đã đăng ký (và quét thêm MaChamCong có trong CheckInOut), tự động thêm nhân viên còn thiếu vào NHANVIEN mà không ghi đè dữ liệu hiện có',
  })
  @ApiResponse({ status: 200, description: 'Kết quả đồng bộ nhân viên từ máy chấm công' })
  async syncUsers(@Body() dto: SyncAttendanceDto = {}) {
    let deviceUsers: Array<{ machineUserId: number; name: string }> = [];
    let deviceOnline = false;

    try {
      deviceUsers = await this.attendanceSyncService.fetchDeviceUsers(dto?.device);
      deviceOnline = true;
    } catch {
      deviceOnline = false;
      deviceUsers = [];
    }

    return this.hrmIntegrationService.syncUsersFromDeviceAndLogs(
      deviceUsers,
      deviceOnline,
    );
  }

  @Get(['auto-sync', 'auto-sync/status'])
  @ApiOperation({
    summary: 'Trạng thái tiến trình tự động đồng bộ định kỳ',
  })
  async getAutoSyncStatus() {
    return this.attendanceAutoSyncService.getStatus();
  }

  @Post('auto-sync/run')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Chạy tiến trình tự động đồng bộ ngay lập tức',
  })
  async runAutoSyncNow() {
    return this.attendanceAutoSyncService.runNow();
  }

  @Get(['realtime', 'realtime-sync/status'])
  @ApiOperation({
    summary: 'Trạng thái luồng đồng bộ thời gian thực (Realtime TCP)',
  })
  async getRealtimeSyncStatus() {
    return this.attendanceRealtimeSyncService.getStatus();
  }

  @Post(['realtime/reconnect', 'realtime-sync/reconnect'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Khởi động lại kết nối Socket Realtime với máy chấm công',
  })
  async reconnectRealtimeSync() {
    return this.attendanceRealtimeSyncService.reconnect();
  }

  @Get(['daily-sync', 'daily-full-sync/status'])
  @ApiOperation({
    summary: 'Trạng thái tiến trình đồng bộ Full toàn diện mỗi ngày',
  })
  async getDailyFullSyncStatus() {
    return this.attendanceDailyFullSyncService.getStatus();
  }
}
