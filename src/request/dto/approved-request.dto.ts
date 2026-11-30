import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class ApprovedRequestDetailsDto {
  @IsOptional()
  @IsString()
  leaveType?: 'ANNUAL' | 'UNPAID' | 'SICK' | 'MATERNITY' | 'OTHER';

  @IsOptional()
  @IsString()
  timeRange?: 'FULL_DAY' | 'MORNING' | 'AFTERNOON';

  @IsOptional()
  @IsNumber()
  @Min(0)
  approvedOtHours?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  otRate?: number;

  @IsOptional()
  @IsString()
  confirmedCheckIn?: string;

  @IsOptional()
  @IsString()
  confirmedCheckOut?: string;

  // Dành riêng cho Xác Nhận Công Việc / Công Tác
  @IsOptional()
  @IsString()
  workLocation?: string; // Nơi làm việc / địa điểm công tác

  @IsOptional()
  @IsString()
  workTask?: string; // Nội dung công việc thực hiện
}

export class ApprovedRequestDto {
  @IsString()
  requestId!: string;

  @IsEnum(['LEAVE', 'OT', 'ATTENDANCE_CONFIRM', 'WORK_CONFIRM', 'BUSINESS_TRIP', 'MEAL_CUT'], {
    message:
      'type must be LEAVE, OT, ATTENDANCE_CONFIRM, WORK_CONFIRM, BUSINESS_TRIP, or MEAL_CUT',
  })
  type!:
    | 'LEAVE'
    | 'OT'
    | 'ATTENDANCE_CONFIRM'
    | 'WORK_CONFIRM'
    | 'BUSINESS_TRIP'
    | 'MEAL_CUT';

  @IsString()
  employeeCode!: string;

  @IsInt()
  @Min(1)
  machineUserId!: number;

  @IsDateString({}, { message: 'date must be in YYYY-MM-DD format' })
  date!: string;

  @IsOptional()
  details?: ApprovedRequestDetailsDto;

  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @IsString()
  approvedAt?: string;
}
