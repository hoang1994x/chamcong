import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsIP,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class ListAttendanceRecordsQueryDto {
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @IsOptional()
  @IsIP()
  deviceIp?: string;

  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
