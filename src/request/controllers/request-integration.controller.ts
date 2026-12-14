import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { ApprovedRequestDto } from '../dto/approved-request.dto';
import { RequestIntegrationService } from '../services/request-integration.service';

@ApiTags('Attendance Requests Integration')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('attendance-requests')
export class RequestIntegrationController {
  constructor(
    private readonly requestService: RequestIntegrationService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách đơn từ đã phê duyệt',
    description: 'Lấy danh sách các đơn đã duyệt (nghỉ phép, làm thêm OT, bù công, công tác) đồng bộ từ App Request',
  })
  @ApiQuery({ name: 'month', required: false, description: 'Lọc theo tháng (YYYY-MM)' })
  @ApiQuery({ name: 'date', required: false, description: 'Lọc theo ngày (YYYY-MM-DD)' })
  @ApiQuery({ name: 'employeeCode', required: false, description: 'Lọc theo mã nhân viên' })
  @ApiResponse({ status: 200, description: 'Danh sách đơn từ' })
  async listRequests(
    @Query('month') month?: string,
    @Query('date') date?: string,
    @Query('employeeCode') employeeCode?: string,
  ) {
    return this.requestService.listApprovedRequests({
      month,
      date,
      employeeCode,
    });
  }

  @Get('approved')
  @ApiOperation({
    summary: 'Danh sách đơn từ (Alias /approved)',
    description: 'Endpoint tương thích ngược với GET /api/v1/requests',
  })
  async listApprovedRequests(
    @Query('month') month?: string,
    @Query('date') date?: string,
    @Query('employeeCode') employeeCode?: string,
  ) {
    return this.listRequests(month, date, employeeCode);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tiếp nhận đơn từ đã phê duyệt',
    description: 'Endpoint nhận dữ liệu đơn đã duyệt từ App Request gửi sang',
  })
  @ApiResponse({ status: 201, description: 'Lưu đơn thành công' })
  async createApprovedRequest(@Body() dto: ApprovedRequestDto) {
    return this.requestService.saveApprovedRequest(dto);
  }

  @Post('approved')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tiếp nhận đơn từ (Alias /approved)',
    description: 'Endpoint tương thích ngược với POST /api/v1/requests',
  })
  async handleApprovedRequest(@Body() dto: ApprovedRequestDto) {
    return this.requestService.saveApprovedRequest(dto);
  }

  @Get('config')
  @ApiOperation({
    summary: 'Xem cấu hình liên thông App Request',
    description: 'Thông tin URL và Token kết nối với App Request',
  })
  async getConfig() {
    return this.requestService.getExternalConfig();
  }

  @Post(['sync', 'pull-sync'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Kích hoạt kéo đơn từ App Request',
    description: 'Chủ động gọi API sang App Request để kéo dữ liệu đơn đã duyệt về MySQL',
  })
  @ApiResponse({ status: 200, description: 'Kéo dữ liệu hoàn tất' })
  async pullFromExternal(
    @Query('month') monthQuery?: string,
    @Body()
    body?: {
      month?: string;
      from?: string;
      to?: string;
      customUrl?: string;
      customToken?: string;
    },
  ) {
    const month = body?.month || monthQuery;
    return this.requestService.pullApprovedRequestsFromExternal({
      month,
      from: body?.from,
      to: body?.to,
      customUrl: body?.customUrl,
      customToken: body?.customToken,
    });
  }
}
