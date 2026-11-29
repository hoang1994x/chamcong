import { IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateMachineUserIdDto {
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @IsInt()
  @Min(1)
  newMachineUserId!: number;

  @IsOptional()
  @IsString()
  newMachineName?: string;
}


