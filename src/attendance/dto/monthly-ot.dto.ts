import { IsBoolean, IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class SaveMonthlyOtOverrideDto {
  @IsString()
  employeeCode!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'workDate phải có định dạng YYYY-MM-DD' })
  workDate!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  otHours!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  sundayHours?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  holidayHours?: number;

  @IsOptional()
  @IsString()
  note?: string;
}

export class LockMonthlyOtDto {
  @IsString()
  @Matches(/^\d{4}-\d{2}$/, { message: 'month phải có định dạng YYYY-MM' })
  month!: string;

  @IsOptional()
  @IsString()
  departmentName?: string;

  @IsBoolean()
  lock!: boolean;
}
