import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class SyncHrmEmployeeDto {
  @IsOptional()
  @IsEnum(['upsert', 'delete'], {
    message: 'action must be either "upsert" or "delete"',
  })
  action?: 'upsert' | 'delete';

  @IsString()
  employeeCode!: string;

  @IsInt()
  @Min(1)
  machineUserId!: number;

  @IsString()
  employeeName!: string;

  @IsOptional()
  @IsString()
  machineName?: string;

  companyCode?: string;

  @IsOptional()
  @IsString()
  departmentCode?: string;

  @IsOptional()
  @IsString()
  departmentName?: string;

  @IsOptional()
  @IsEnum(['active', 'inactive'])
  status?: 'active' | 'inactive';

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsString()
  birthDate?: string;

  @IsOptional()
  @IsString()
  idCard?: string;

  @IsOptional()
  @IsString()
  mst?: string;

  @IsOptional()
  @IsString()
  hireDate?: string;

  @IsOptional()
  @IsString()
  nganHang?: string;

  @IsOptional()
  @IsString()
  stk?: string;
}

export class SaveEmployeeDto extends SyncHrmEmployeeDto {
  @IsOptional()
  @IsString()
  declare companyCode?: string;
}
