import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TaxBracketDto {
  @ApiProperty({ description: 'Mức trần thu nhập tính thuế (0 nếu không giới hạn)', example: 10000000 })
  @IsNumber()
  den!: number;

  @ApiProperty({ description: 'Thuế suất %', example: 5 })
  @IsNumber()
  ts!: number;
}

export class PayrollSettingsDto {
  @ApiPropertyOptional({ description: 'Công chuẩn / tháng', default: 26 })
  @IsOptional()
  @IsNumber()
  congChuan?: number;

  @ApiPropertyOptional({ description: 'Số giờ / công', default: 8 })
  @IsOptional()
  @IsNumber()
  gioCong?: number;

  @ApiPropertyOptional({ description: 'Hệ số làm thêm giờ OT', default: 1.5 })
  @IsOptional()
  @IsNumber()
  heSoOT?: number;

  @ApiPropertyOptional({ description: 'Lương cơ sở (để tính trần BHXH, BHYT)', default: 2340000 })
  @IsOptional()
  @IsNumber()
  luongCoSo?: number;

  @ApiPropertyOptional({ description: 'Lương tối thiểu vùng (trần BHTN)', default: 5310000 })
  @IsOptional()
  @IsNumber()
  ltVung?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ BHXH NLĐ đóng (%)', default: 8 })
  @IsOptional()
  @IsNumber()
  bhxhNLD?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ BHYT NLĐ đóng (%)', default: 1.5 })
  @IsOptional()
  @IsNumber()
  bhytNLD?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ BHTN NLĐ đóng (%)', default: 1 })
  @IsOptional()
  @IsNumber()
  bhtnNLD?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ BHXH DN đóng (%)', default: 17.5 })
  @IsOptional()
  @IsNumber()
  bhxhDN?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ BHYT DN đóng (%)', default: 3 })
  @IsOptional()
  @IsNumber()
  bhytDN?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ BHTN DN đóng (%)', default: 1 })
  @IsOptional()
  @IsNumber()
  bhtnDN?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ KPCĐ DN đóng (%)', default: 2 })
  @IsOptional()
  @IsNumber()
  kpcdDN?: number;

  @ApiPropertyOptional({ description: 'Mức giảm trừ gia cảnh bản thân (VNĐ/tháng)', default: 15500000 })
  @IsOptional()
  @IsNumber()
  gtBanThan?: number;

  @ApiPropertyOptional({ description: 'Mức giảm trừ mỗi người phụ thuộc (VNĐ/tháng)', default: 6200000 })
  @IsOptional()
  @IsNumber()
  gtNPT?: number;

  @ApiPropertyOptional({ description: 'Biểu thuế lũy tiến từng phần', type: [TaxBracketDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TaxBracketDto)
  bacThue?: TaxBracketDto[];
}

export class EmployeeSalaryDto {
  @ApiProperty({ description: 'Mã nhân viên' })
  @IsString()
  employeeCode!: string;

  @ApiPropertyOptional({ description: 'Lương cơ bản', default: 0 })
  @IsOptional()
  @IsNumber()
  luongCB?: number;

  @ApiPropertyOptional({ description: 'Lương đóng bảo hiểm', default: 0 })
  @IsOptional()
  @IsNumber()
  luongBH?: number;

  @ApiPropertyOptional({ description: 'Phụ cấp chịu thuế (trách nhiệm, xăng xe, nhà ở...)', default: 0 })
  @IsOptional()
  @IsNumber()
  pcChiuThue?: number;

  @ApiPropertyOptional({ description: 'Phụ cấp không chịu thuế (ăn trưa, điện thoại...)', default: 730000 })
  @IsOptional()
  @IsNumber()
  pcKhongThue?: number;

  @ApiPropertyOptional({ description: 'Số người phụ thuộc', default: 0 })
  @IsOptional()
  @IsNumber()
  soNPT?: number;

  @ApiPropertyOptional({ description: 'Mã số thuế cá nhân' })
  @IsOptional()
  @IsString()
  mst?: string;

  @ApiPropertyOptional({ description: 'Số CCCD' })
  @IsOptional()
  @IsString()
  cccd?: string;

  @ApiPropertyOptional({ description: 'Số tài khoản ngân hàng' })
  @IsOptional()
  @IsString()
  stk?: string;

  @ApiPropertyOptional({ description: 'Tên ngân hàng' })
  @IsOptional()
  @IsString()
  nganHang?: string;
}

export class PayrollExtraDto {
  @ApiProperty({ description: 'Kỳ tháng (YYYY-MM)', example: '2026-11' })
  @IsString()
  monthPeriod!: string;

  @ApiProperty({ description: 'Mã nhân viên' })
  @IsString()
  employeeCode!: string;

  @ApiPropertyOptional({ description: 'Tiền thưởng tháng', default: 0 })
  @IsOptional()
  @IsNumber()
  thuong?: number;

  @ApiPropertyOptional({ description: 'Tạm ứng', default: 0 })
  @IsOptional()
  @IsNumber()
  tamUng?: number;

  @ApiPropertyOptional({ description: 'Khấu trừ khác', default: 0 })
  @IsOptional()
  @IsNumber()
  khauTru?: number;

  @ApiPropertyOptional({ description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  ghiChu?: string;
}

export class GrossNetCalculateDto {
  @ApiProperty({ description: 'Số tiền nhập vào', example: 30000000 })
  @IsNumber()
  amount!: number;

  @ApiProperty({ description: 'Loại lương: gross hoặc net', enum: ['gross', 'net'], example: 'gross' })
  @IsString()
  type!: 'gross' | 'net';

  @ApiPropertyOptional({ description: 'Lương đóng bảo hiểm (bỏ trống lấy bằng lương gross)' })
  @IsOptional()
  @IsNumber()
  luongBH?: number;

  @ApiPropertyOptional({ description: 'Số người phụ thuộc', default: 0 })
  @IsOptional()
  @IsNumber()
  soNPT?: number;
}

export class SalaryGradeDto {
  @ApiProperty({ description: 'Mã ngạch bậc lương', example: 'KY_SU_RD' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'Tên ngạch lương / chức danh', example: 'Kỹ sư Nghiên cứu & Phát triển' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Mức lương chuẩn theo ngạch (P1)', example: 16000000 })
  @IsNumber()
  salaryP1!: number;

  @ApiPropertyOptional({ description: 'Mô tả chức năng nhiệm vụ (JD)' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Tiêu chuẩn năng lực của ngạch' })
  @IsOptional()
  @IsString()
  competencyStandards?: string;
}

export class AssessCompetencyDto {
  @ApiProperty({ description: 'Mã nhân viên', example: '00537' })
  @IsString()
  employeeCode!: string;

  @ApiProperty({ description: 'Mã ngạch lương (P1)', example: 'CONG_NHAN_B3' })
  @IsString()
  gradeCode!: string;

  @ApiProperty({ description: 'Tỷ lệ % năng lực cá nhân đạt được (P2)', example: 90 })
  @IsNumber()
  competencyRate!: number;

  @ApiPropertyOptional({ description: 'Ghi chú / Nhận xét đánh giá năng lực' })
  @IsOptional()
  @IsString()
  competencyNote?: string;

  @ApiPropertyOptional({ description: 'Tự động áp dụng mức P2 vào Lương đóng BHXH hàng tháng', default: true })
  @IsOptional()
  applyToInsurance?: boolean;
}

export class DepartmentPieceworkRateDto {
  @ApiProperty({ description: 'Tên phòng ban / phân xưởng', example: 'PX1,3' })
  @IsString()
  departmentName!: string;

  @ApiProperty({ description: 'Mức lương khoán mặc định (VNĐ/giờ)', example: 38000 })
  @IsNumber()
  baseHourlyRate!: number;

  @ApiPropertyOptional({ description: 'Mốc hệ số khi nhân sự nơi khác đến hỗ trợ bộ phận này', example: 1.0 })
  @IsOptional()
  @IsNumber()
  supportSkillMultiplier?: number;

  @ApiPropertyOptional({ description: 'Mô tả / Ghi chú' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class SkillGradeDto {
  @ApiProperty({ description: 'Mã bậc tay nghề', example: 'BAC_1' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'Tên bậc thợ', example: 'Bậc 1/7' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Hệ số lương khoán bậc thợ', example: 1.0 })
  @IsNumber()
  multiplier!: number;

  @ApiPropertyOptional({ description: 'Mô tả tiêu chuẩn bậc' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class WorkerAssignmentDto {
  @ApiProperty({ description: 'Mã nhân viên', example: '00537' })
  @IsString()
  employeeCode!: string;

  @ApiProperty({ description: 'Là công nhân sản xuất (hưởng lương khoán SP)', example: true })
  isWorker!: boolean;

  @ApiPropertyOptional({ description: 'Mã bậc tay nghề (BAC_1..BAC_7)', example: 'BAC_2' })
  @IsOptional()
  @IsString()
  skillGradeCode?: string;

  @ApiPropertyOptional({ description: 'Hệ số tay nghề nhân hệ số với mức khoán', example: 1.1 })
  @IsOptional()
  @IsNumber()
  skillMultiplier?: number;

  @ApiPropertyOptional({ description: 'Đơn giá khoán riêng nếu khác bộ phận (VNĐ/giờ)' })
  @IsOptional()
  @IsNumber()
  customPieceworkHourlyRate?: number;
}

export class BatchWorkerAssignmentDto {
  @ApiProperty({ description: 'Danh sách nhân viên gán bậc thợ & phân loại', type: [WorkerAssignmentDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => WorkerAssignmentDto)
  items!: WorkerAssignmentDto[];
}

export class MonthlyKpiDto {
  @ApiProperty({ description: 'Kỳ tháng (YYYY-MM)', example: '2026-11' })
  @IsString()
  monthPeriod!: string;

  @ApiPropertyOptional({ description: 'Mã nhân viên (nếu set KPI cá nhân)' })
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @ApiPropertyOptional({ description: 'Tên phòng ban (nếu set KPI bộ phận)' })
  @IsOptional()
  @IsString()
  departmentName?: string;

  @ApiPropertyOptional({ description: 'Tỷ lệ KPI cá nhân (1.0 = 100%, 0.9 = 90%)', example: 1.0 })
  @IsOptional()
  @IsNumber()
  personalKpiRate?: number;

  @ApiPropertyOptional({ description: 'Tỷ lệ KPI bộ phận (1.0 = 100%, 0.95 = 95%)', example: 1.0 })
  @IsOptional()
  @IsNumber()
  deptKpiRate?: number;

  @ApiPropertyOptional({ description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class BatchMonthlyKpiDto {
  @ApiProperty({ description: 'Kỳ tháng (YYYY-MM)', example: '2026-11' })
  @IsString()
  monthPeriod!: string;

  @ApiProperty({ description: 'Danh sách cài đặt KPI', type: [MonthlyKpiDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MonthlyKpiDto)
  items!: MonthlyKpiDto[];
}
