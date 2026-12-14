import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { SaveEmployeeDto } from '../dto/sync-hrm-employee.dto';
import { AuthService } from '../../auth/auth.service';
import { UpdateMachineUserIdDto } from '../dto/update-machine-user-id.dto';
import { HrmIntegrationService } from '../services/hrm-integration.service';

@ApiTags('Employees')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('employees')
export class EmployeesController {
  constructor(private readonly hrmService: HrmIntegrationService, private readonly auth: AuthService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách nhân viên',
    description: 'Lấy danh sách nhân sự đã đồng bộ từ HRM hoặc máy chấm công, hỗ trợ tìm kiếm, lọc theo phòng ban và trạng thái làm việc',
  })
  @ApiQuery({ name: 'search', required: false, description: 'Từ khóa tìm theo tên, mã NV hoặc mã chấm công' })
  @ApiQuery({ name: 'department', required: false, description: 'Tên hoặc mã phòng ban' })
  @ApiQuery({ name: 'status', required: false, description: 'active | inactive | all' })
  @ApiResponse({ status: 200, description: 'Danh sách nhân viên' })
  async listEmployees(
    @Query('search') search?: string,
    @Query('companyCode') companyCode?: string,
    @Query('department') department?: string,
    @Query('status') status?: string,
  ) {
    return this.hrmService.listEmployees({ search, companyCode, department, status });
  }

  @Patch('batch-status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cập nhật trạng thái (Đang làm / Đã nghỉ việc) hàng loạt' })
  async batchUpdateStatus(
    @Body() dto: { employeeCodes: string[]; status: 'active' | 'inactive'; note?: string },
  ) {
    return this.hrmService.batchUpdateEmployeeStatus(dto.employeeCodes || [], dto.status, dto.note);
  }

  @Get('next-machine-id')
  @ApiOperation({
    summary: 'Gợi ý mã máy chấm công (User ID) tiếp theo',
    description: 'Quét cơ sở dữ liệu và trả về số User ID nguyên lớn nhất chưa sử dụng trên máy chấm công',
  })
  @ApiResponse({ status: 200, description: 'Mã số gợi ý tiếp theo' })
  async getNextMachineUserId() {
    return this.hrmService.getNextMachineUserId();
  }

  @Get(':code')
  @ApiOperation({
    summary: 'Chi tiết nhân viên',
    description: 'Lấy thông tin chi tiết một nhân viên theo mã nhân viên hoặc mã chấm công',
  })
  @ApiParam({ name: 'code', description: 'Mã nhân viên (HRM) hoặc Mã chấm công' })
  @ApiResponse({ status: 200, description: 'Thông tin nhân viên' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy nhân viên' })
  async getEmployee(@Param('code') code: string) {
    return this.hrmService.getEmployeeByCode(code);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Tạo hoặc đồng bộ thông tin nhân viên',
    description: 'Thêm mới hoặc cập nhật hồ sơ nhân sự vào hệ thống chấm công',
  })
  @ApiResponse({ status: 201, description: 'Tạo / cập nhật nhân viên thành công' })
  async createOrUpdateEmployee(
    @Body() dto: SaveEmployeeDto,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    if (dto.companyCode) await this.auth.requireOrganizationManager(authorization, cookie);
    return this.hrmService.syncEmployee(dto);
  }

  @Patch(':code/machine-id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Gắn hoặc đổi mã máy chấm công (User ID vân tay)',
    description: 'Cập nhật mã chấm công (User ID số) trên máy chấm công tương ứng với hồ sơ nhân viên',
  })
  @ApiParam({ name: 'code', description: 'Mã nhân viên (HRM)' })
  @ApiResponse({ status: 200, description: 'Gắn mã thành công và đã đồng bộ các bản ghi liên quan' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy nhân viên' })
  @ApiResponse({ status: 409, description: 'Mã máy đã được cấp cho người khác' })
  async updateMachineUserId(
    @Param('code') code: string,
    @Body() dto: UpdateMachineUserIdDto,
  ) {
    return this.hrmService.updateMachineUserId({
      employeeCode: code || dto.employeeCode || '',
      newMachineUserId: dto.newMachineUserId,
      newMachineName: dto.newMachineName,
    });
  }

  @Patch(':code/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Chuyển trạng thái nhân sự (Đang làm việc / Đã nghỉ việc)' })
  async updateStatus(
    @Param('code') code: string,
    @Body() dto: { status: 'active' | 'inactive'; note?: string },
  ) {
    return this.hrmService.updateEmployeeStatus(code, dto.status, dto.note);
  }

  @Patch(':code/details')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cập nhật thông tin chi tiết nhân sự' })
  async updateDetails(
    @Param('code') code: string,
    @Body() dto: any,
    @Headers('authorization') authorization?: string,
    @Headers('cookie') cookie?: string,
  ) {
    if (dto.companyCode !== undefined || dto.departmentCode !== undefined) {
      await this.auth.requireOrganizationManager(authorization, cookie);
    }
    return this.hrmService.updateEmployeeDetails(code, dto);
  }

  @Delete(':code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Vô hiệu hóa nhân viên',
    description: 'Đánh dấu nhân viên đã nghỉ việc / vô hiệu hóa chấm công',
  })
  @ApiParam({ name: 'code', description: 'Mã nhân viên' })
  @ApiResponse({ status: 200, description: 'Đã vô hiệu hóa nhân viên' })
  async deactivateEmployee(@Param('code') code: string) {
    return this.hrmService.deactivateEmployee(code);
  }
}

