import { IsInt, IsOptional, IsString, NotEquals } from 'class-validator';

export class UpdateMachineUserIdDto {
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @IsInt()
  @NotEquals(0, { message: 'Mã máy chấm công không được bằng 0 (có thể nhập số dương hoặc số âm).' })
  newMachineUserId!: number;

  @IsOptional()
  @IsString()
  newMachineName?: string;
}


