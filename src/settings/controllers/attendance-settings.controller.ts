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
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import {
  BatchDailyShiftPlanDto,
  DailyShiftPlanDto,
  GeneralSettingsDto,
  HolidayDto,
  ShiftAssignmentDto,
  WorkShiftDto,
} from '../dto/attendance-settings.dto';
import { AttendanceSettingsService } from '../services/attendance-settings.service';

/**
 * Menu "Thiết lập chấm công" dành cho HR.
 */
@ApiTags('Settings')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('settings')
export class AttendanceSettingsController {
  constructor(private readonly settingsService: AttendanceSettingsService) {}

  @Get('general')
  @ApiOperation({
    summary: 'Lấy cấu hình quy tắc chấm công chung',
    description: 'Các ngày làm việc trong tuần, số phút đi muộn/về sớm, giờ chuẩn',
  })
  getGeneral() {
    return this.settingsService.getGeneralSettings();
  }

  @Put('general')
  @ApiOperation({ summary: 'Cập nhật toàn bộ cấu hình chấm công chung' })
  updateGeneral(@Body() dto: GeneralSettingsDto) {
    return this.settingsService.updateGeneralSettings(dto);
  }

  @Patch('general')
  @ApiOperation({ summary: 'Cập nhật một phần cấu hình chấm công chung' })
  patchGeneral(@Body() dto: GeneralSettingsDto) {
    return this.settingsService.updateGeneralSettings(dto);
  }

  @Get('shifts')
  @ApiOperation({ summary: 'Danh mục ca làm việc' })
  listShifts() {
    return this.settingsService.listShifts();
  }

  @Post('shifts')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Tạo ca làm việc mới' })
  @ApiResponse({ status: 201, description: 'Tạo ca làm việc thành công' })
  createShift(@Body() dto: WorkShiftDto) {
    return this.settingsService.createShift(dto);
  }

  @Put('shifts/:id')
  @ApiOperation({ summary: 'Cập nhật thông tin ca làm việc' })
  @ApiParam({ name: 'id', description: 'ID ca làm việc' })
  updateShift(@Param('id', ParseIntPipe) id: number, @Body() dto: WorkShiftDto) {
    return this.settingsService.updateShift(id, dto);
  }

  @Delete('shifts/:id')
  @ApiOperation({ summary: 'Xóa ca làm việc' })
  @ApiParam({ name: 'id', description: 'ID ca làm việc' })
  deleteShift(@Param('id', ParseIntPipe) id: number) {
    return this.settingsService.deleteShift(id);
  }

  @Get('holidays')
  @ApiOperation({ summary: 'Danh sách ngày lễ & nghỉ bù' })
  @ApiQuery({ name: 'year', required: false, description: 'Năm (YYYY)' })
  listHolidays(@Query('year') year?: string) {
    const y = year ? Number.parseInt(year, 10) : undefined;
    return this.settingsService.listHolidays(Number.isNaN(y) ? undefined : y);
  }

  @Post('holidays')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Thêm ngày nghỉ lễ mới' })
  @ApiResponse({ status: 201, description: 'Thêm ngày lễ thành công' })
  createHoliday(@Body() dto: HolidayDto) {
    return this.settingsService.createHoliday(dto);
  }

  @Delete('holidays/:id')
  @ApiOperation({ summary: 'Xóa ngày nghỉ lễ' })
  @ApiParam({ name: 'id', description: 'ID ngày lễ' })
  deleteHoliday(@Param('id', ParseIntPipe) id: number) {
    return this.settingsService.deleteHoliday(id);
  }

  @Get('shift-assignments')
  @ApiOperation({ summary: 'Danh sách phân ca theo phòng ban / nhân viên' })
  listAssignments() {
    return this.settingsService.listAssignments();
  }

  @Post('shift-assignments')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Gán ca làm việc cho phòng ban' })
  @ApiResponse({ status: 201, description: 'Gán ca thành công' })
  createAssignment(@Body() dto: ShiftAssignmentDto) {
    return this.settingsService.createAssignment(dto);
  }

  @Delete('shift-assignments/:id')
  @ApiOperation({ summary: 'Hủy phân ca' })
  @ApiParam({ name: 'id', description: 'ID phân ca' })
  deleteAssignment(@Param('id', ParseIntPipe) id: number) {
    return this.settingsService.deleteAssignment(id);
  }

  private getScopedDept(role?: string, encodedDept?: string): string | undefined {
    if (role === 'manager' && encodedDept) {
      try {
        return decodeURIComponent(encodedDept);
      } catch {
        return encodedDept;
      }
    }
    return undefined;
  }

  @Get('my-schedule')
  @ApiOperation({ summary: 'Lịch phân ca làm việc cá nhân của nhân viên đang đăng nhập' })
  @ApiQuery({ name: 'month', required: false, description: 'Tháng (YYYY-MM)' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Ngày bắt đầu (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, description: 'Ngày kết thúc (YYYY-MM-DD)' })
  getMySchedule(
    @Req() req: any,
    @Query('month') month?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Headers('x-user-code') headerUserCode?: string,
  ) {
    const employeeCode = String(
      req?.user?.employeeCode || req?.user?.MaNhanVien || headerUserCode || req?.user?.username || '',
    ).trim();

    let from = startDate;
    let to = endDate;
    if (!from || !to) {
      const m = month && /^\d{4}-\d{2}$/.test(month)
        ? month
        : new Date().toISOString().slice(0, 7);
      const [y, mo] = m.split('-').map(Number);
      const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
      from = `${m}-01`;
      to = `${m}-${String(lastDay).padStart(2, '0')}`;
    }

    return this.settingsService.getMySchedule(employeeCode, from, to);
  }

  @Get('daily-plans')
  @ApiOperation({ summary: 'Lấy danh sách phân ca từng người từng ngày, ca linh hoạt & điều động hỗ trợ' })
  listDailyPlans(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
    @Query('department') department?: string,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const scopedDept = this.getScopedDept(role, encodedDept);
    return this.settingsService.listDailyPlans(startDate, endDate, scopedDept || department || undefined);
  }

  @Post('daily-plans')
  @ApiOperation({ summary: 'Lưu phân ca / ca linh hoạt / điều động hỗ trợ / giờ HC cho 1 ngày-nhân sự' })
  upsertDailyPlan(
    @Body() dto: DailyShiftPlanDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
    @Headers('x-user-code') userCode?: string,
  ) {
    const scopedDept = this.getScopedDept(role, encodedDept);
    return this.settingsService.upsertDailyPlan(dto, userCode, scopedDept);
  }

  @Post('daily-plans/batch')
  @ApiOperation({ summary: 'Lưu hàng loạt phân ca theo ngày / tuần / tháng' })
  batchUpsertDailyPlans(
    @Body() dto: BatchDailyShiftPlanDto,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
    @Headers('x-user-code') userCode?: string,
  ) {
    const scopedDept = this.getScopedDept(role, encodedDept);
    return this.settingsService.batchUpsertDailyPlans(dto.items || [], userCode, scopedDept);
  }

  @Delete('daily-plans/:id')
  @ApiOperation({ summary: 'Xóa lịch phân ca ngày' })
  deleteDailyPlan(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-role') role?: string,
    @Headers('x-user-department') encodedDept?: string,
  ) {
    const scopedDept = this.getScopedDept(role, encodedDept);
    return this.settingsService.deleteDailyPlan(id, scopedDept);
  }

  @Get('period-locks')
  @ApiOperation({ summary: 'Danh sách các kỳ công đã chốt (MySQL)' })
  listPeriodLocks() {
    return this.settingsService.listPeriodLocks();
  }

  @Post('period-locks')
  @ApiOperation({ summary: 'Chốt hoặc mở khóa kỳ công tháng' })
  setPeriodLock(
    @Body() dto: { monthPeriod: string; isLocked: boolean; note?: string },
    @Headers('x-user-code') userCode?: string,
  ) {
    return this.settingsService.setPeriodLock(dto.monthPeriod, dto.isLocked, userCode, dto.note);
  }

  @Get('rbac-modules')
  @ApiOperation({ summary: 'Danh sách phân hệ & hành động có thể phân quyền' })
  getRbacModules() {
    return this.settingsService.getRbacModules();
  }

  @Get('roles')
  @ApiOperation({ summary: 'Danh sách vai trò & ma trận phân quyền chi tiết (MySQL)' })
  listRoles() {
    return this.settingsService.listRoles();
  }

  @Post('roles')
  @ApiOperation({ summary: 'Tạo mới hoặc cập nhật vai trò và ma trận quyền' })
  async upsertRole(
    @Body()
    dto: {
      roleKey: string;
      label: string;
      description?: string;
      dataScope?: 'self' | 'department' | 'all';
      color?: string;
      bgColor?: string;
      sortOrder?: number;
      permissions?: Record<string, any>;
    },
    @Headers('x-user-role') role?: string,
  ) {
    const allowed =
      (await this.settingsService.hasRolePermission(role, 'settings.permissions', 'edit')) ||
      (await this.settingsService.hasRolePermission(role, 'system_settings', 'edit'));
    if (role && !allowed) {
      throw new ForbiddenException('Bạn không có quyền chỉnh sửa ma trận phân quyền.');
    }

    // Ngăn leo thang quyền: người không phải Admin không thể tự sửa vai trò của chính mình hoặc vai trò Admin,
    // và không thể cấp quyền mà bản thân chưa được cấp.
    if (role && role !== 'admin') {
      const targetKey = String(dto.roleKey || '').trim().toLowerCase();
      if (targetKey === 'admin' || targetKey === role.toLowerCase()) {
        throw new ForbiddenException(
          'Chỉ Admin hệ thống mới được chỉnh sửa quyền của vai trò Admin hoặc vai trò của chính bạn.',
        );
      }
      if (dto.permissions) {
        for (const [modKey, perm] of Object.entries(dto.permissions)) {
          for (const act of ['view', 'create', 'edit', 'delete', 'approve', 'export'] as const) {
            if (perm?.[act]) {
              const callerHas = await this.settingsService.hasRolePermission(role, modKey, act);
              if (!callerHas) {
                throw new ForbiddenException(
                  `Bạn không thể cấp quyền "${act}" trên "${modKey}" vì vai trò của bạn không có quyền này.`,
                );
              }
            }
          }
        }
      }
    }

    const res = await this.settingsService.upsertRole(dto);
    AttendanceAuthGuard.clearSessionCache();
    return res;
  }

  @Post('roles/reset-defaults')
  @ApiOperation({ summary: 'Khôi phục ma trận phân quyền mặc định cho 5 vai trò hệ thống' })
  async resetDefaultRoles(@Headers('x-user-role') role?: string) {
    if (role && role !== 'admin') {
      throw new ForbiddenException('Chỉ Admin hệ thống mới được khôi phục phân quyền mặc định.');
    }
    const res = await this.settingsService.resetDefaultRoles();
    AttendanceAuthGuard.clearSessionCache();
    return res;
  }

  @Delete('roles/:roleKey')
  @ApiOperation({ summary: 'Xóa vai trò tùy chỉnh' })
  async deleteRole(
    @Param('roleKey') roleKey: string,
    @Headers('x-user-role') role?: string,
  ) {
    if (role && role !== 'admin') {
      throw new ForbiddenException('Chỉ Admin hệ thống mới được xóa vai trò.');
    }
    const res = await this.settingsService.deleteRole(roleKey);
    AttendanceAuthGuard.clearSessionCache();
    return res;
  }

  @Get('accounts')
  @ApiOperation({ summary: 'Danh sách tài khoản người dùng (MySQL)' })
  listUserAccounts() {
    return this.settingsService.listUserAccounts();
  }

  @Post('accounts')
  @ApiOperation({ summary: 'Tạo hoặc cập nhật tài khoản người dùng' })
  async upsertUserAccount(
    @Body()
    dto: {
      id?: number;
      username: string;
      fullName: string;
      role: string;
      department?: string;
      employeeCode?: string;
      allowedDepartments?: string;
      password?: string;
      active?: boolean;
    },
    @Headers('x-user-role') role?: string,
  ) {
    const allowed =
      (await this.settingsService.hasRolePermission(role, 'settings.accounts', 'edit')) ||
      (await this.settingsService.hasRolePermission(role, 'system_settings', 'edit'));
    if (role && !allowed) {
      throw new ForbiddenException('Bạn không có quyền quản lý tài khoản.');
    }
    if (role && role !== 'admin') {
      if (String(dto.role || '').trim().toLowerCase() === 'admin') {
        throw new ForbiddenException('Chỉ Admin hệ thống mới được cấp quyền Admin cho tài khoản.');
      }
      if (dto.id) {
        const accounts = await this.settingsService.listUserAccounts();
        const target = accounts.find((a) => a.id === Number(dto.id));
        if (target && target.role === 'admin') {
          throw new ForbiddenException('Chỉ Admin hệ thống mới được chỉnh sửa tài khoản Admin.');
        }
      }
    }
    const res = await this.settingsService.upsertUserAccount(dto);
    AttendanceAuthGuard.clearSessionCache();
    return res;
  }

  @Patch('accounts/:id/toggle')
  @ApiOperation({ summary: 'Bật / khóa trạng thái tài khoản' })
  async toggleUserAccount(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: { active: boolean },
    @Headers('x-user-role') role?: string,
  ) {
    const allowed =
      (await this.settingsService.hasRolePermission(role, 'settings.accounts', 'edit')) ||
      (await this.settingsService.hasRolePermission(role, 'system_settings', 'edit'));
    if (role && !allowed) {
      throw new ForbiddenException('Bạn không có quyền khóa/mở tài khoản.');
    }
    if (role && role !== 'admin') {
      const accounts = await this.settingsService.listUserAccounts();
      const target = accounts.find((a) => a.id === id);
      if (target && target.role === 'admin') {
        throw new ForbiddenException('Chỉ Admin hệ thống mới được khóa/mở tài khoản Admin.');
      }
    }
    return this.settingsService.toggleUserAccountStatus(id, Boolean(dto?.active));
  }

  @Post('accounts/sync-employees')
  @ApiOperation({ summary: 'Tạo nhanh tài khoản nhân viên từ danh sách NHANVIEN' })
  async syncAccountsFromEmployees(@Headers('x-user-role') role?: string) {
    const allowed =
      (await this.settingsService.hasRolePermission(role, 'settings.accounts', 'create')) ||
      (await this.settingsService.hasRolePermission(role, 'system_settings', 'create'));
    if (role && !allowed) {
      throw new ForbiddenException('Bạn không có quyền đồng bộ tài khoản.');
    }
    return this.settingsService.syncAccountsFromEmployees();
  }

  @Delete('accounts/:id')
  @ApiOperation({ summary: 'Xóa tài khoản người dùng' })
  async deleteUserAccount(
    @Param('id', ParseIntPipe) id: number,
    @Headers('x-user-role') role?: string,
  ) {
    const allowed =
      (await this.settingsService.hasRolePermission(role, 'settings.accounts', 'delete')) ||
      (await this.settingsService.hasRolePermission(role, 'system_settings', 'delete'));
    if (role && !allowed) {
      throw new ForbiddenException('Bạn không có quyền xóa tài khoản.');
    }
    if (role && role !== 'admin') {
      const accounts = await this.settingsService.listUserAccounts();
      const target = accounts.find((a) => a.id === id);
      if (target && target.role === 'admin') {
        throw new ForbiddenException('Chỉ Admin hệ thống mới được xóa tài khoản Admin.');
      }
    }
    return this.settingsService.deleteUserAccount(id);
  }
}
