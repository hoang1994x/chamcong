import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MobilePunchDto {
  @ApiProperty({ description: 'Mã nhân viên (HRM)' })
  @IsString()
  employeeCode!: string;

  @ApiProperty({ description: 'Mã chấm công (User ID)' })
  @IsNumber()
  machineUserId!: number;

  @ApiProperty({ description: 'Vĩ độ GPS (Latitude) từ thiết bị' })
  @IsNumber()
  latitude!: number;

  @ApiProperty({ description: 'Kinh độ GPS (Longitude) từ thiết bị' })
  @IsNumber()
  longitude!: number;

  @ApiProperty({ description: 'Ảnh chụp khuôn mặt (Base64 data URL từ Camera)' })
  @IsString()
  photoBase64!: string;

  @ApiPropertyOptional({ enum: ['in', 'out'], description: 'Loại chấm: in (Vào) hoặc out (Ra)' })
  @IsOptional()
  @IsEnum(['in', 'out'])
  punchType?: 'in' | 'out';

  @ApiPropertyOptional({ description: 'Thông tin thiết bị di động' })
  @IsOptional()
  @IsString()
  deviceInfo?: string;

  @ApiPropertyOptional({ description: 'Đánh dấu gửi từ App Mobile Native (Capacitor)' })
  @IsOptional()
  @IsBoolean()
  isNativeApp?: boolean;

  @ApiPropertyOptional({ description: 'Nền tảng Native (android / ios)' })
  @IsOptional()
  @IsString()
  nativePlatform?: string;

  @ApiPropertyOptional({ description: 'Cờ phát hiện Fake GPS / Mock Location từ Native' })
  @IsOptional()
  @IsBoolean()
  isMockLocation?: boolean;

  @ApiPropertyOptional({ description: 'Lý do nghi ngờ Fake GPS nếu có' })
  @IsOptional()
  @IsString()
  mockReason?: string;
}

