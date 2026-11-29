import { IsOptional, IsString, Matches } from 'class-validator';

export class MonthlyAttendanceQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}$/, {
    message: 'month must use YYYY-MM format (e.g. 2026-10).',
  })
  month?: string;

  @IsOptional()
  @IsString()
  department?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
