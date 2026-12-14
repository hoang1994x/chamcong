import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { ATTENDANCE_RECORD_REPOSITORY } from '../attendance.constants';
import { DailyAttendanceQueryDto } from '../dto/daily-attendance-query.dto';
import { ExportDailyAttendanceQueryDto } from '../dto/export-daily-attendance-query.dto';
import { ListAttendanceRecordsQueryDto } from '../dto/list-attendance-records-query.dto';
import { MobilePunchDto } from '../dto/mobile-punch.dto';
import { MonthlyAttendanceQueryDto } from '../dto/monthly-attendance-query.dto';
import { LockMonthlyOtDto, SaveMonthlyOtOverrideDto } from '../dto/monthly-ot.dto';
import { AttendanceRecordRepository } from '../repositories/attendance-record.repository';
import { AttendanceDailyExportService } from '../services/attendance-daily-export.service';
import { AttendanceQueryService } from '../services/attendance-query.service';
import { AttendanceSummaryService } from '../services/attendance-summary.service';
import { MobilePunchService } from '../services/mobile-punch.service';

type DownloadResponse = {
  setHeader(name: string, value: string): void;
  end(data: Buffer): void;
};

@ApiTags('Attendance Records')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('attendance-records')
export class AttendanceController {
  constructor(
    private readonly attendanceQueryService: AttendanceQueryService,
    private readonly attendanceDailyExportService: AttendanceDailyExportService,
    private readonly attendanceSummaryService: AttendanceSummaryService,
    private readonly mobilePunchService: MobilePunchService,
    @Inject(ATTENDANCE_RECORD_REPOSITORY)
    private readonly attendanceRecordRepository: AttendanceRecordRepository,
  ) {}

  @Post('mobile-punch')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Chấm công trực tiếp trên App bằng GPS & Camera',
    description: 'Xác thực khoảng cách GPS (Haversine) và IP mạng Wi-Fi công ty, lưu ảnh selfie chấm công vào hệ thống',
  })
  @ApiResponse({ status: 201, description: 'Chấm công thành công' })
  @ApiResponse({ status: 400, description: 'Ngoài bán kính cho phép hoặc không đúng mạng Wi-Fi công ty' })
  async punchFromMobile(
    @Body() dto: MobilePunchDto,
    @Req() req: { headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } },
  ) {
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp = Array.isArray(forwarded)
      ? forwarded[0]
      : (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : req.socket?.remoteAddress);

    return this.mobilePunchService.processPunch(dto, clientIp);
  }

  @Get('mobile-punches')
  @ApiOperation({
    summary: 'Lịch sử chấm công di động (kèm ảnh chụp và tọa độ GPS)',
    description: 'Dành cho HR và Quản lý hậu kiểm hình ảnh khuôn mặt và vị trí bấm công',
  })
  async listMobilePunches(
    @Query('date') date?: string,
    @Query('machineUserId') machineUserId?: string,
    @Query('employeeCode') employeeCode?: string,
    @Query('limit') limit?: string,
  ) {
    return this.mobilePunchService.listPunches({
      date,
      machineUserId: machineUserId ? Number(machineUserId) : undefined,
      employeeCode,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get(['summaries/daily', 'daily-summary'])
  @ApiOperation({
    summary: 'Tổng hợp chấm công theo ngày',
    description: 'Lấy dữ liệu chấm công chi tiết trong ngày (giờ vào đầu, giờ ra cuối, ký hiệu công, tỷ lệ có mặt)',
  })
  @ApiQuery({ name: 'date', required: false, description: 'Ngày cần xem (YYYY-MM-DD), mặc định hôm nay' })
  @ApiResponse({ status: 200, description: 'Bảng công ngày và thống kê KPI' })
  async getDailySummary(@Query() query: DailyAttendanceQueryDto) {
    return this.attendanceSummaryService.getDailySummary(query.date);
  }

  @Get(['summaries/monthly', 'monthly-summary'])
  @ApiOperation({
    summary: 'Tổng hợp chấm công theo tháng (Ma trận 1 - 31)',
    description: 'Bảng ký hiệu công và số giờ làm việc cả tháng của toàn bộ nhân viên',
  })
  @ApiQuery({ name: 'month', required: false, description: 'Tháng cần xem (YYYY-MM), mặc định tháng hiện tại' })
  @ApiResponse({ status: 200, description: 'Ma trận công tháng và tổng kết' })
  async getMonthlySummary(@Query() query: MonthlyAttendanceQueryDto) {
    return this.attendanceSummaryService.getMonthlySummary(query.month);
  }

  @Get(['exports/monthly', 'export/monthly'])
  @ApiOperation({
    summary: 'Xuất file Excel bảng ký hiệu công tháng',
    description: 'Tải về file Excel bảng công tháng (1 -> 31) đầy đủ ký hiệu X, V, N, CT...',
  })
  async exportMonthly(
    @Query() query: MonthlyAttendanceQueryDto,
    @Res() response: DownloadResponse,
  ) {
    const result = await this.attendanceSummaryService.exportMonthly(query.month, {
      department: query.department,
      search: query.search,
    });

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(result.filename)}"`,
    );
    response.end(result.buffer);
  }

  @Get(['exports/monthly-hours', 'export/monthly-hours'])
  @ApiOperation({
    summary: 'Xuất file Excel bảng số giờ làm việc tháng',
    description: 'Tải về file Excel thống kê số giờ làm việc từng ngày trong tháng để tính lương',
  })
  async exportMonthlyHours(
    @Query() query: MonthlyAttendanceQueryDto,
    @Res() response: DownloadResponse,
  ) {
    const result = await this.attendanceSummaryService.exportMonthlyHours(query.month, {
      department: query.department,
      search: query.search,
    });

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(result.filename)}"`,
    );
    response.end(result.buffer);
  }

  @Get(['exports/monthly-ot', 'export/monthly-ot'])
  @ApiOperation({
    summary: 'Xuất file Excel báo cáo tăng ca theo giờ từng ngày trong tháng',
    description: 'Tải về file Excel chi tiết số giờ tăng ca (OT thường, Chủ Nhật, Lễ) từng ngày 1 -> 31',
  })
  async exportMonthlyOt(
    @Query() query: MonthlyAttendanceQueryDto,
    @Res() response: DownloadResponse,
  ) {
    const result = await this.attendanceSummaryService.exportMonthlyOt(query.month, {
      department: query.department,
      search: query.search,
    });

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(result.filename)}"`,
    );
    response.end(result.buffer);
  }

  @Put('monthly-ot/override')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Chỉnh sửa giờ tăng ca (OT) theo ngày cho công nhân / nhân viên xưởng / lương khoán',
  })
  async saveMonthlyOtOverride(
    @Body() dto: SaveMonthlyOtOverrideDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') department?: string,
    @Headers('x-user-code') employeeCode?: string,
  ) {
    return this.attendanceSummaryService.saveOtOverride(dto, {
      role,
      department,
      employeeCode,
    });
  }

  @Post('monthly-ot/lock')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Khóa chốt hoặc mở khóa bảng tăng ca tháng theo bộ phận / toàn công ty',
  })
  async lockMonthlyOt(
    @Body() dto: LockMonthlyOtDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') department?: string,
    @Headers('x-user-code') employeeCode?: string,
  ) {
    return this.attendanceSummaryService.setOtMonthLock(dto, {
      role,
      department,
      employeeCode,
    });
  }

  @Get(['exports/daily', 'export/daily'])
  @ApiOperation({
    summary: 'Xuất file Excel chấm công theo ngày',
    description: 'Tải về file Excel chi tiết giờ vào/ra của từng nhân sự trong ngày',
  })
  async exportDaily(
    @Query() query: ExportDailyAttendanceQueryDto,
    @Res() response: DownloadResponse,
  ) {
    const result = await this.attendanceDailyExportService.exportDaily(query.date, {
      department: query.department,
      search: query.search,
    });

    response.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(result.filename)}"`,
    );
    response.end(result.buffer);
  }

  @Get()
  @ApiOperation({
    summary: 'Danh sách nhật ký quẹt thẻ chi tiết (Raw Logs)',
    description: 'Tra cứu lịch sử quẹt thẻ thô từ máy chấm công theo khoảng thời gian và phân trang',
  })
  @ApiResponse({ status: 200, description: 'Danh sách bản ghi quẹt thẻ' })
  async listRecords(@Query() query: ListAttendanceRecordsQueryDto) {
    const result = await this.attendanceQueryService.list(query);
    const total = await this.attendanceRecordRepository.count(query);

    return {
      data: result,
      meta: {
        total,
        limit: query.limit ?? 100,
        offset: query.offset ?? 0,
      },
    };
  }
}
