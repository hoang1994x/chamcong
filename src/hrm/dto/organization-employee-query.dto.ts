import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class OrganizationEmployeeViewDto {
  @IsOptional()
  @IsIn(['profile'])
  view?: 'profile';
}

export class OrganizationEmployeeQueryDto extends OrganizationEmployeeViewDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  companyCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  departmentCode?: string;

  @IsOptional()
  @IsIn(['active', 'inactive', 'all'])
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  afterCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:[1-9][0-9]?|100)$/)
  limit?: string;
}
