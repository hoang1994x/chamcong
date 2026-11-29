import { Type } from 'class-transformer';
import { IsObject, IsOptional, ValidateNested } from 'class-validator';
import { DeviceConfigDto } from './device-config.dto';

export class SyncAttendanceDto {
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => DeviceConfigDto)
  device?: DeviceConfigDto;
}
