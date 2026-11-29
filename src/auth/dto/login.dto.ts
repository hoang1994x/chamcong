import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ description: 'Tên đăng nhập HRM / Mã nhân viên' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập Username' })
  username!: string;

  @ApiProperty({ description: 'Mật khẩu tài khoản HRM' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập Password' })
  password!: string;
}
