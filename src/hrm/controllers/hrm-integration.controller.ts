import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { SyncHrmBatchDto } from '../dto/sync-hrm-batch.dto';
import { SyncHrmEmployeeDto } from '../dto/sync-hrm-employee.dto';
import { UpdateMachineUserIdDto } from '../dto/update-machine-user-id.dto';
import { HrmIntegrationService } from '../services/hrm-integration.service';

@ApiTags('HRM Integration')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('hrm')
export class HrmIntegrationController {
  private readonly expectedApiKey?: string;

  constructor(
    private readonly hrmService: HrmIntegrationService,
    configService: ConfigService,
  ) {
    this.expectedApiKey = configService.get<string>('HRM_API_KEY')?.trim();
  }

  private verifyAuth(headers: Record<string, string | undefined>) {
    if (!this.expectedApiKey) {
      return; // Không cấu hình khóa thì cho phép gọi nội bộ
    }

    const apiKey =
      headers['x-api-key'] ||
      headers['authorization']?.replace(/^Bearer\s+/i, '');

    if (apiKey !== this.expectedApiKey) {
      throw new UnauthorizedException('Khóa xác thực HRM không hợp lệ hoặc thiếu.');
    }
  }

  @Post('employees/sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Webhook đồng bộ thông tin 1 nhân viên từ HRM',
    description: 'Endpoint tiếp nhận webhook từ phần mềm HRM khi có nhân sự mới hoặc cập nhật',
  })
  @ApiHeader({ name: 'x-api-key', required: false, description: 'API Key xác thực (nếu HRM_API_KEY được bật)' })
  @ApiResponse({ status: 200, description: 'Đồng bộ thành công' })
  async syncEmployee(
    @Body() dto: SyncHrmEmployeeDto,
    @Headers() headers: Record<string, string | undefined>,
  ) {
    this.verifyAuth(headers);
    return this.hrmService.syncEmployee(dto);
  }

  @Post('employees/sync-batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Webhook đồng bộ danh sách nhân viên hàng loạt',
    description: 'Tiếp nhận mảng danh sách nhân sự từ hệ thống HRM gửi sang',
  })
  @ApiHeader({ name: 'x-api-key', required: false, description: 'API Key xác thực' })
  @ApiResponse({ status: 200, description: 'Đồng bộ hàng loạt thành công' })
  async syncBatch(
    @Body() dto: SyncHrmBatchDto,
    @Headers() headers: Record<string, string | undefined>,
  ) {
    this.verifyAuth(headers);
    return this.hrmService.syncBatch(dto.employees);
  }

  @Get('employees')
  @ApiOperation({
    summary: 'Danh sách nhân viên (Alias HRM)',
    description: 'Endpoint alias tương thích ngược với GET /api/v1/employees',
  })
  async listEmployees(
    @Query('search') search?: string,
    @Query('department') department?: string,
  ) {
    return this.hrmService.listEmployees({ search, department });
  }

  @Get('departments')
  @ApiOperation({
    summary: 'Danh sách phòng ban đã đồng bộ từ HRM',
    description: 'Trả về danh sách phòng ban hiện có trong bảng PHONGBAN sau khi đồng bộ từ HRM',
  })
  async listDepartments() {
    return this.hrmService.listDepartments();
  }

  @Get('companies')
  async listCompanies() {
    return this.hrmService.listCompanies();
  }

  @Get('config')
  @ApiOperation({
    summary: 'Cấu hình kết nối HRM',
    description: 'Xem thông số cấu hình API gọi sang hệ thống HRM',
  })
  async getHrmConfig() {
    return this.hrmService.getHrmConfig();
  }

  @Get('next-machine-id')
  @ApiOperation({
    summary: 'Gợi ý mã máy chấm công (Alias)',
    description: 'Endpoint alias tương thích ngược với GET /api/v1/employees/next-machine-id',
  })
  async getNextMachineUserId() {
    return this.hrmService.getNextMachineUserId();
  }

  @Post('employees/bind-machine-id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Gắn mã máy chấm công (Alias)',
    description: 'Endpoint alias tương thích ngược với PATCH /api/v1/employees/:code/machine-id',
  })
  async updateMachineUserId(@Body() dto: UpdateMachineUserIdDto) {
    return this.hrmService.updateMachineUserId({
      employeeCode: dto.employeeCode || '',
      newMachineUserId: dto.newMachineUserId,
      newMachineName: dto.newMachineName,
    });
  }

  @Post(['sync', 'pull-sync'])
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Kích hoạt đồng bộ kéo nhân sự từ HRM',
    description: 'Chủ động gọi API sang HRM để kéo danh sách nhân sự mới nhất về lưu vào MySQL',
  })
  @ApiResponse({ status: 200, description: 'Kéo dữ liệu hoàn tất' })
  async pullFromHrm(
    @Body() body?: { customUrl?: string; customToken?: string },
  ) {
    return this.hrmService.pullEmployeesFromHrm(body);
  }

  @Post('dkpharma/preview')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xem trước đối soát nhân sự từ DKPharma App API (server.dkpharma.io.vn)',
  })
  async previewDkpharmaSync(
    @Body()
    body?: {
      baseUrl?: string;
      username?: string;
      password?: string;
      token?: string;
      appId?: string | number;
    },
  ) {
    return this.hrmService.previewDkpharmaSync(body);
  }

  @Post('dkpharma/apply')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Áp dụng đồng bộ danh sách nhân sự DKPharma đã đối soát vào MySQL',
  })
  async applyDkpharmaSync(@Body() body: { items: any[] }) {
    return this.hrmService.applyDkpharmaSync(body?.items || []);
  }
}
