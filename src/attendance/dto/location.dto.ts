import { IsBoolean, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LocationDto {
  @ApiProperty({ description: 'Mã địa điểm (VD: VP_HANOI, NM_BACNINH)' })
  @IsString()
  code!: string;

  @ApiProperty({ description: 'Tên địa điểm (VD: Trụ sở DK Pharma)' })
  @IsString()
  name!: string;

  @ApiProperty({ description: 'Vĩ độ GPS (Latitude)', example: 21.028511 })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ description: 'Kinh độ GPS (Longitude)', example: 105.854444 })
  @IsNumber()
  longitude!: number;

  @ApiPropertyOptional({ description: 'Bán kính cho phép chấm công (mét)', default: 100 })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(5000)
  radiusMeters?: number;

  @ApiPropertyOptional({ description: 'Danh sách IP mạng Wi-Fi công ty (cách nhau bởi dấu phẩy)' })
  @IsOptional()
  @IsString()
  allowedIps?: string;

  @ApiPropertyOptional({ description: 'Trạng thái hoạt động', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

