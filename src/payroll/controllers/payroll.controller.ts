import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import {
  AssessCompetencyDto,
  EmployeeSalaryDto,
  GrossNetCalculateDto,
  PayrollExtraDto,
  PayrollSettingsDto,
  SalaryGradeDto,
  DepartmentPieceworkRateDto,
  SkillGradeDto,
  WorkerAssignmentDto,
  BatchWorkerAssignmentDto,
  MonthlyKpiDto,
  BatchMonthlyKpiDto,
} from '../dto/payroll.dto';
import {
  CreateCompetencyDto,
  ImportPositionCsvDto,
  SaveAssessmentDto,
  SavePositionStandardsDto,
} from '../dto/competency.dto';
import { PayrollService } from '../services/payroll.service';

@ApiTags('Payroll')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('payroll')
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get('settings')
  @ApiOperation({
    summary: 'Lấy cấu hình chính sách lương, thuế và bảo hiểm',
  })
  @ApiResponse({ status: 200, description: 'Cấu hình chính sách lương' })
  async getSettings() {
    return this.payrollService.getSettings();
  }

  @Put('settings')
  @ApiOperation({
    summary: 'Cập nhật cấu hình chính sách lương, thuế và bảo hiểm',
  })
  async updateSettings(@Body() dto: PayrollSettingsDto) {
    return this.payrollService.updateSettings(dto);
  }

  @Get('salaries')
  @ApiOperation({
    summary: 'Danh sách hồ sơ lương cơ bản & phụ cấp nhân viên',
  })
  async listEmployeeSalaries() {
    return this.payrollService.listEmployeeSalaries();
  }

  @Post('salaries')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cập nhật mức lương và phụ cấp cho 1 nhân viên',
  })
  async updateEmployeeSalary(@Body() dto: EmployeeSalaryDto) {
    return this.payrollService.updateEmployeeSalary(dto);
  }

  @Get('grades')
  @ApiOperation({
    summary: 'Lấy danh mục ngạch bậc lương theo vị trí (P1)',
  })
  async listSalaryGrades() {
    return this.payrollService.listSalaryGrades();
  }

  @Post('grades')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Tạo hoặc cập nhật ngạch lương vị trí (P1) kèm tiêu chuẩn năng lực & JD',
  })
  async saveSalaryGrade(@Body() dto: SalaryGradeDto) {
    return this.payrollService.saveSalaryGrade(dto);
  }

  @Delete('grades/:code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa ngạch bậc lương',
  })
  @ApiParam({ name: 'code', description: 'Mã ngạch lương' })
  async deleteSalaryGrade(@Param('code') code: string) {
    return this.payrollService.deleteSalaryGrade(code);
  }

  @Post('assess-competency')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Đánh giá năng lực nhân viên và tính Lương đóng bảo hiểm P2 = Lương ngạch * % năng lực',
  })
  async assessEmployeeCompetency(@Body() dto: AssessCompetencyDto) {
    return this.payrollService.assessEmployeeCompetency(dto);
  }

  @Post('extra')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cập nhật tiền thưởng, tạm ứng, khấu trừ theo tháng',
  })
  async saveMonthlyExtra(@Body() dto: PayrollExtraDto) {
    return this.payrollService.saveMonthlyExtra(dto);
  }

  @Get('monthly')
  @ApiOperation({
    summary: 'Tính toán bảng thanh toán tiền lương toàn diện theo tháng',
    description:
      'Tự động tích hợp dữ liệu ngày công, giờ OT từ chấm công và tính toán Lương công, Bảo hiểm, Thuế TNCN lũy tiến 2026, Thực lĩnh.',
  })
  @ApiQuery({ name: 'month', required: false, description: 'Tháng YYYY-MM (Mặc định: tháng hiện tại)' })
  @ApiQuery({ name: 'department', required: false, description: 'Lọc theo phòng ban' })
  async getMonthlyPayroll(
    @Query('month') month?: string,
    @Query('department') department?: string,
  ) {
    return this.payrollService.calculateMonthlyPayroll(month, department);
  }

  @Get('payslip/:employeeCode')
  @ApiOperation({
    summary: 'Lấy chi tiết phiếu lương cá nhân (Payslip) — Kiểm tra trạng thái mở khóa của Admin',
  })
  @ApiParam({ name: 'employeeCode', description: 'Mã nhân viên' })
  @ApiQuery({ name: 'month', required: false, description: 'Tháng YYYY-MM' })
  async getEmployeePayslip(
    @Param('employeeCode') employeeCode: string,
    @Query('month') month?: string,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    let dept: string | undefined;
    if (encodedDept) {
      try {
        dept = decodeURIComponent(encodedDept);
      } catch {
        dept = encodedDept;
      }
    }
    return this.payrollService.getEmployeePayslip(employeeCode, month, role, dept);
  }

  @Get('payslip-access')
  @ApiOperation({ summary: 'Lấy cài đặt mở/khóa xem phiếu lương theo tháng' })
  async getPayslipAccess(@Query('month') month?: string) {
    if (month) {
      return this.payrollService.getPayslipAccess(month);
    }
    return this.payrollService.listPayslipAccess();
  }

  @Post('payslip-access')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Admin cài đặt mở/khóa xem phiếu lương & chọn thành phần được xem' })
  async savePayslipAccess(
    @Body()
    dto: {
      monthPeriod: string;
      isOpen: boolean;
      allowedRoles: string[];
      allowedDepartments?: string[];
      noticeMessage?: string;
    },
    @Headers('x-user-role') role?: string,
    @Headers('x-user-code') userCode?: string,
  ) {
    if (role && role !== 'admin') {
      throw new ForbiddenException('Chỉ Admin mới có quyền kích hoạt mở/khóa xem phiếu lương!');
    }
    return this.payrollService.savePayslipAccess(dto, userCode);
  }

  @Post('calculate-gross-net')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Công cụ tính nhanh chuyển đổi Gross <-> Net',
  })
  async calculateGrossNet(@Body() dto: GrossNetCalculateDto) {
    const settings = await this.payrollService.getSettings();
    return this.payrollService.calculateGrossNet(dto, settings);
  }

  @Get('annual-tax')
  @ApiOperation({
    summary: 'Báo cáo Quyết toán Thuế TNCN & Bảo hiểm cả năm',
    description: 'Tổng hợp 12 tháng theo từng nhân viên và toàn công ty, phục vụ quyết toán thuế và nộp BHXH.',
  })
  @ApiQuery({ name: 'year', required: false, description: 'Năm quyết toán (YYYY)' })
  async getAnnualTaxReport(@Query('year') year?: string) {
    return this.payrollService.getAnnualTaxReport(year);
  }

  @Get('analytics')
  @ApiOperation({
    summary: 'Báo cáo phân tích chuyên sâu (Analytics Dashboard)',
    description: 'Quỹ lương theo phòng ban, Top thu nhập cao nhất, Top nghỉ nhiều nhất và Sinh nhật nhân sự.',
  })
  @ApiQuery({ name: 'month', required: false, description: 'Tháng phân tích (YYYY-MM)' })
  async getPayrollAnalytics(@Query('month') month?: string) {
    return this.payrollService.getPayrollAnalytics(month);
  }

  // =========================================================================
  // PHÂN HỆ TỪ ĐIỂN NĂNG LỰC ASK & KHUNG TIÊU CHUẨN VỊ TRÍ
  // =========================================================================

  @Get('competencies')
  @ApiOperation({
    summary: 'Lấy danh mục Từ điển Năng lực ASK (Kiến thức, Kỹ năng, Thái độ)',
  })
  async listCompetencies() {
    return this.payrollService.listCompetencies();
  }

  @Post('competencies')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Thêm mới hoặc cập nhật năng lực vào Từ điển ASK (Dành cho Quản lý & HR)',
  })
  async saveCompetency(@Body() dto: CreateCompetencyDto) {
    return this.payrollService.saveCompetency(dto);
  }

  @Delete('competencies/:code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa năng lực khỏi Từ điển',
  })
  @ApiParam({ name: 'code', description: 'Mã năng lực (VD: KT.02)' })
  async deleteCompetency(@Param('code') code: string) {
    return this.payrollService.deleteCompetency(code);
  }

  @Get('positions')
  @ApiOperation({
    summary: 'Danh sách các vị trí công việc đã có khung chuẩn năng lực',
  })
  async listPositionsWithStandards() {
    return this.payrollService.listPositionsWithStandards();
  }

  @Get('positions/:positionCode/standards')
  @ApiOperation({
    summary: 'Lấy chi tiết bộ khung tiêu chuẩn năng lực của 1 vị trí',
  })
  @ApiParam({ name: 'positionCode', description: 'Mã vị trí (VD: CHUYEN_VIEN_IT)' })
  async getPositionStandards(@Param('positionCode') positionCode: string) {
    return this.payrollService.getPositionStandards(positionCode);
  }

  @Post('positions/standards')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lưu hoặc cập nhật khung tiêu chuẩn cho vị trí công việc',
  })
  async savePositionStandards(@Body() dto: SavePositionStandardsDto) {
    return this.payrollService.savePositionStandards(dto);
  }

  @Post('positions/import-csv')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Import bộ khung tiêu chuẩn cho vị trí riêng từ file Excel/CSV',
  })
  async importPositionFromCsv(@Body() dto: ImportPositionCsvDto) {
    return this.payrollService.importPositionFromCsv(dto);
  }

  @Delete('positions/:positionCode')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Xóa toàn bộ bộ khung tiêu chuẩn của vị trí',
  })
  @ApiParam({ name: 'positionCode', description: 'Mã vị trí' })
  async deletePositionStandards(@Param('positionCode') positionCode: string) {
    return this.payrollService.deletePositionStandards(positionCode);
  }

  // =========================================================================
  // PHÂN HỆ BIỂU MẪU ĐÁNH GIÁ NĂNG LỰC BM01_P2
  // =========================================================================

  @Get('assessments')
  @ApiOperation({
    summary: 'Danh sách các phiếu đánh giá năng lực nhân viên BM01_P2',
  })
  @ApiQuery({ name: 'period', required: false, description: 'Kỳ đánh giá (VD: 2025)' })
  @ApiQuery({ name: 'department', required: false, description: 'Lọc theo phòng ban' })
  @ApiQuery({ name: 'status', required: false, description: 'Lọc theo trạng thái' })
  async listAssessments(
    @Query('period') period?: string,
    @Query('department') department?: string,
    @Query('status') status?: string,
  ) {
    return this.payrollService.listAssessments(period, department, status);
  }

  @Get('assessments/:id')
  @ApiOperation({
    summary: 'Lấy chi tiết biểu mẫu đánh giá BM01_P2 theo ID',
  })
  @ApiParam({ name: 'id', description: 'ID biểu mẫu đánh giá' })
  async getAssessmentById(@Param('id') id: string) {
    return this.payrollService.getAssessmentById(parseInt(id, 10));
  }

  @Post('assessments')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Lưu kết quả biểu mẫu đánh giá BM01_P2 và đồng bộ sang Lương P2 & BHXH',
  })
  async saveAssessment(@Body() dto: SaveAssessmentDto) {
    return this.payrollService.saveAssessment(dto);
  }

  @Post('assessments/batch-generate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Khởi tạo hàng loạt biểu mẫu BM01_P2 cho nhân sự chưa có hồ sơ ở trạng thái PENDING_REVIEW (Chưa kiểm tra)',
  })
  async batchGenerateAssessments(
    @Body('period') period?: string,
    @Body('departmentName') departmentName?: string,
    @Body('defaultGradeCode') defaultGradeCode?: string,
  ) {
    return this.payrollService.batchGenerateAssessments(period, departmentName, defaultGradeCode);
  }

  @Post('assessments/:id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Ký duyệt / Cập nhật trạng thái biểu mẫu BM01_P2',
  })
  @ApiParam({ name: 'id', description: 'ID biểu mẫu đánh giá' })
  async updateAssessmentStatus(
    @Param('id') id: string,
    @Body('status') status: string,
    @Body('note') note?: string,
  ) {
    return this.payrollService.updateAssessmentStatus(parseInt(id, 10), status, note);
  }

  // =========================================================================
  // PHÂN HỆ LƯƠNG KHOÁN SẢN PHẨM & BẬC TAY NGHỀ CÔNG NHÂN (THEO BỘ PHẬN)
  // =========================================================================

  private parseWorkshopUser(role?: string, encodedDept?: string) {
    if (role === 'hr') {
      throw new ForbiddenException(
        'HR không có quyền xem hoặc chỉnh sửa phần thiết lập lương khoán & bậc tay nghề của xưởng.',
      );
    }
    let dept: string | undefined;
    if (encodedDept) {
      try {
        dept = decodeURIComponent(encodedDept);
      } catch {
        dept = encodedDept;
      }
    }
    return {
      role: role || 'admin',
      scopedDept: role === 'manager' ? (dept || '__NONE__') : undefined,
    };
  }

  @Get('piecework-rates')
  @ApiOperation({ summary: 'Lấy định mức lương khoán mặc định theo từng bộ phận' })
  async listDepartmentPieceworkRates(
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { scopedDept } = this.parseWorkshopUser(role, encodedDept);
    return this.payrollService.listDepartmentPieceworkRates(scopedDept);
  }

  @Post('piecework-rates')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lưu hoặc cập nhật định mức lương khoán theo bộ phận' })
  async saveDepartmentPieceworkRate(
    @Body() dto: DepartmentPieceworkRateDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { scopedDept } = this.parseWorkshopUser(role, encodedDept);
    if (scopedDept && dto.departmentName.trim() !== scopedDept) {
      throw new ForbiddenException(
        `Quản đốc chỉ được phép sửa đơn giá của xưởng mình ("${scopedDept}").`,
      );
    }
    return this.payrollService.saveDepartmentPieceworkRate(dto);
  }

  @Delete('piecework-rates/:departmentName')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xóa định mức lương khoán của bộ phận' })
  async deleteDepartmentPieceworkRate(
    @Param('departmentName') departmentName: string,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { role: r } = this.parseWorkshopUser(role, encodedDept);
    if (r === 'manager') {
      throw new ForbiddenException('Chỉ Admin mới có quyền xóa cấu hình đơn giá bộ phận.');
    }
    return this.payrollService.deleteDepartmentPieceworkRate(departmentName);
  }

  @Get('skill-grades')
  @ApiOperation({ summary: 'Danh mục bậc tay nghề và hệ số nhân lương khoán' })
  async listSkillGrades(
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    this.parseWorkshopUser(role, encodedDept);
    return this.payrollService.listSkillGrades();
  }

  @Post('skill-grades')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lưu hoặc cập nhật bậc tay nghề & hệ số' })
  async saveSkillGrade(
    @Body() dto: SkillGradeDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { role: r } = this.parseWorkshopUser(role, encodedDept);
    if (r === 'manager') {
      throw new ForbiddenException('Chỉ Admin mới được chỉnh sửa danh mục chuẩn 7 bậc nghề.');
    }
    return this.payrollService.saveSkillGrade(dto);
  }

  @Delete('skill-grades/:code')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xóa bậc tay nghề' })
  async deleteSkillGrade(
    @Param('code') code: string,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { role: r } = this.parseWorkshopUser(role, encodedDept);
    if (r === 'manager') {
      throw new ForbiddenException('Chỉ Admin mới được xóa danh mục chuẩn 7 bậc nghề.');
    }
    return this.payrollService.deleteSkillGrade(code);
  }

  @Get('workers')
  @ApiOperation({ summary: 'Danh sách nhân viên với phân loại Công nhân/Văn phòng và bậc tay nghề' })
  @ApiQuery({ name: 'department', required: false, description: 'Lọc theo phòng ban' })
  async listWorkers(
    @Query('department') department?: string,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { scopedDept } = this.parseWorkshopUser(role, encodedDept);
    return this.payrollService.listWorkers(scopedDept || department);
  }

  @Post('workers')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cập nhật phân loại công nhân và gán bậc thợ cho 1 nhân viên' })
  async updateWorkerAssignment(
    @Body() dto: WorkerAssignmentDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { scopedDept } = this.parseWorkshopUser(role, encodedDept);
    return this.payrollService.updateWorkerAssignment(dto, scopedDept);
  }

  @Post('workers/batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cập nhật hàng loạt phân loại công nhân và bậc tay nghề' })
  async batchUpdateWorkers(
    @Body() dto: BatchWorkerAssignmentDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const { scopedDept } = this.parseWorkshopUser(role, encodedDept);
    return this.payrollService.batchUpdateWorkers(dto, scopedDept);
  }

  @Get('monthly-kpi')
  @ApiOperation({ summary: 'Lấy danh sách KPI tháng theo cá nhân và phòng ban' })
  @ApiQuery({ name: 'month', required: true, description: 'Tháng YYYY-MM' })
  async getMonthlyKpi(@Query('month') month: string) {
    return this.payrollService.getMonthlyKpi(month);
  }

  @Post('monthly-kpi')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lưu KPI tháng cho cá nhân hoặc phòng ban' })
  async saveMonthlyKpi(@Body() dto: MonthlyKpiDto) {
    return this.payrollService.saveMonthlyKpi(dto);
  }

  @Post('monthly-kpi/batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lưu hàng loạt KPI tháng' })
  async batchSaveMonthlyKpi(@Body() dto: BatchMonthlyKpiDto) {
    return this.payrollService.batchSaveMonthlyKpi(dto);
  }
}
