import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { AttendanceAuthGuard } from '../../auth/guards/attendance-auth.guard';
import { MealService } from '../services/meal.service';

@ApiTags('Meal')
@ApiBearerAuth('JWT-auth')
@UseGuards(AttendanceAuthGuard)
@Controller('meal')
export class MealController {
  constructor(private readonly mealService: MealService) {}

  @Get('report')
  @ApiOperation({ summary: 'Báo cáo công ăn & bảng kê tiền ăn theo tháng' })
  @ApiQuery({ name: 'year', required: false })
  @ApiQuery({ name: 'month', required: false })
  @ApiQuery({ name: 'department', required: false })
  async getMonthlyReport(
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('department') department?: string,
  ) {
    const now = new Date();
    const y = year ? Number(year) : now.getFullYear();
    const m = month ? Number(month) : now.getMonth() + 1;
    return this.mealService.getMonthlyReport(y, m, department || undefined);
  }

  @Post('sync-from-attendance')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đồng bộ công ăn tháng từ Bảng chấm công & Đơn từ' })
  async syncFromAttendance(
    @Body() body: { year: number; month: number; overwriteManual?: boolean },
  ) {
    const now = new Date();
    return this.mealService.syncFromAttendance(
      Number(body.year || now.getFullYear()),
      Number(body.month || now.getMonth() + 1),
      Boolean(body.overwriteManual),
    );
  }

  @Put('cell')
  @ApiOperation({ summary: 'Cập nhật ký hiệu công ăn 1 ngày của nhân viên' })
  async updateCell(
    @Body()
    body: {
      year: number;
      month: number;
      employeeCode: string;
      day: number;
      symbol: string;
      note?: string;
      updatedBy?: string;
    },
  ) {
    return this.mealService.upsertDailyCell(body);
  }

  @Put('note')
  @ApiOperation({ summary: 'Cập nhật ghi chú công ăn tháng của nhân viên' })
  async updateNote(
    @Body() body: { year: number; month: number; employeeCode: string; note: string },
  ) {
    return this.mealService.updateEmployeeNote(body);
  }

  @Put('extra-row')
  @ApiOperation({ summary: 'Cập nhật ô dữ liệu khách / thời vụ / sinh viên / khoán ăn' })
  async updateExtraRow(
    @Body()
    body: {
      year: number;
      month: number;
      rowType: 'GUEST' | 'ALLOWANCE';
      label: string;
      day: number;
      value: string;
      paymentStatus?: string;
      unitPrice?: number;
    },
  ) {
    return this.mealService.upsertExtraRowCell(body);
  }

  @Delete('extra-row')
  @ApiOperation({ summary: 'Xóa 1 dòng đối tượng ngoài biên chế' })
  async deleteExtraRow(
    @Query('year', ParseIntPipe) year: number,
    @Query('month', ParseIntPipe) month: number,
    @Query('rowType') rowType: string,
    @Query('label') label: string,
  ) {
    return this.mealService.deleteExtraRow(year, month, rowType, label);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Lấy cấu hình đơn giá suất ăn & VAT theo tháng' })
  async getSettings(@Query('year') year?: string, @Query('month') month?: string) {
    const now = new Date();
    return this.mealService.getMonthlySettings(
      year ? Number(year) : now.getFullYear(),
      month ? Number(month) : now.getMonth() + 1,
    );
  }

  @Put('settings')
  @ApiOperation({ summary: 'Cập nhật đơn giá suất ăn & VAT theo tháng' })
  async updateSettings(
    @Body() body: { year: number; month: number; unitPrice?: number; vatPercent?: number },
  ) {
    return this.mealService.updateMonthlySettings(
      Number(body.year),
      Number(body.month),
      { unitPrice: body.unitPrice, vatPercent: body.vatPercent },
    );
  }

  @Get('cut-regimes')
  @ApiOperation({ summary: 'Danh sách chế độ cắt cơm (thai sản / con nhỏ)' })
  async listCutRegimes() {
    return this.mealService.listCutRegimes();
  }

  @Post('cut-regimes')
  @ApiOperation({ summary: 'Thêm hoặc cập nhật chế độ cắt cơm' })
  async upsertCutRegime(
    @Body()
    body: {
      id?: number;
      employeeCode: string;
      reason: string;
      startDate: string;
      endDate: string;
      note?: string;
    },
  ) {
    return this.mealService.upsertCutRegime(body);
  }

  @Delete('cut-regimes/:id')
  @ApiOperation({ summary: 'Xóa chế độ cắt cơm' })
  async deleteCutRegime(@Param('id', ParseIntPipe) id: number) {
    return this.mealService.deleteCutRegime(id);
  }

  @Get('export')
  @ApiOperation({ summary: 'Xuất file Excel Báo công ăn & Bảng kê tiền ăn' })
  async exportExcel(
    @Res() res: any,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('department') department?: string,
  ) {
    const now = new Date();
    const y = year ? Number(year) : now.getFullYear();
    const m = month ? Number(month) : now.getMonth() + 1;
    const buffer = await this.mealService.exportMonthlyExcel(y, m, department || undefined);
    const filename = `Bao_Cong_An_T${String(m).padStart(2, '0')}_${y}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  }
}
