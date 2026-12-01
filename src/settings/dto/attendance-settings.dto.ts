import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export class GeneralSettingsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(7)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workingDays?: number[];

  @IsOptional()
  @IsInt()
  defaultShiftId?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(240)
  lateGraceMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(240)
  earlyLeaveGraceMinutes?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(24)
  standardHoursPerDay?: number;

  @IsOptional()
  @IsBoolean()
  requireGpsVerification?: boolean;

  @IsOptional()
  @IsBoolean()
  requireNativeAppForGps?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(12)
  halfDayMinHours?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(24)
  fullDayMinHours?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  singlePunchCredit?: number;
}

export class WorkShiftDto {
  @IsString()
  @MaxLength(32)
  code!: string;

  @IsString()
  @MaxLength(128)
  name!: string;

  @Matches(TIME_PATTERN, { message: 'startTime phải có dạng HH:mm' })
  startTime!: string;

  @Matches(TIME_PATTERN, { message: 'endTime phải có dạng HH:mm' })
  endTime!: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'breakStart phải có dạng HH:mm' })
  breakStart?: string;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'breakEnd phải có dạng HH:mm' })
  breakEnd?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(24)
  workHours?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class HolidayDto {
  @IsDateString({}, { message: 'date phải có dạng YYYY-MM-DD' })
  date!: string;

  @IsString()
  @MaxLength(128)
  name!: string;

  @IsOptional()
  @IsBoolean()
  isPaid?: boolean;
}

export class ShiftAssignmentDto {
  @IsIn(['DEPARTMENT', 'EMPLOYEE'])
  targetType!: 'DEPARTMENT' | 'EMPLOYEE';

  @IsString()
  @MaxLength(64)
  targetCode!: string;

  @Type(() => Number)
  @IsInt()
  shiftId!: number;

  @IsDateString()
  effectiveFrom!: string;

  @IsOptional()
  @IsDateString()
  effectiveTo?: string;
}

export class DailyShiftPlanDto {
  @IsDateString({}, { message: 'workDate phải có dạng YYYY-MM-DD' })
  workDate!: string;

  @IsString()
  @MaxLength(32)
  employeeCode!: string;

  @IsIn(['FIXED', 'FLEXIBLE', 'OFF'])
  shiftType!: 'FIXED' | 'FLEXIBLE' | 'OFF';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  shiftId?: number | null;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'customStartTime phải có dạng HH:mm' })
  customStartTime?: string | null;

  @IsOptional()
  @Matches(TIME_PATTERN, { message: 'customEndTime phải có dạng HH:mm' })
  customEndTime?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(480)
  customBreakMinutes?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  supportDepartment?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(24)
  adminHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string | null;
}

export class BatchDailyShiftPlanDto {
  @IsArray()
  items!: DailyShiftPlanDto[];
}

