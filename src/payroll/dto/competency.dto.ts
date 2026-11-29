import { IsArray, IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateCompetencyDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  groupCode!: string; // 'KT', 'KN', 'TD', 'QL'

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsOptional()
  definition?: string;

  @IsOptional()
  levels?: any[];
}

export class PositionStandardItemDto {
  @IsString()
  @IsNotEmpty()
  competencyCode!: string;

  @IsNumber()
  weight!: number;

  @IsNumber()
  targetLevel!: number;

  @IsNumber()
  @IsOptional()
  sortOrder?: number;
}

export class SavePositionStandardsDto {
  @IsString()
  @IsNotEmpty()
  positionCode!: string;

  @IsString()
  @IsNotEmpty()
  positionName!: string;

  @IsArray()
  items!: PositionStandardItemDto[];
}

export class ImportPositionCsvDto {
  @IsString()
  @IsNotEmpty()
  positionCode!: string;

  @IsString()
  @IsNotEmpty()
  positionName!: string;

  @IsString()
  @IsNotEmpty()
  csvContent!: string;
}

export class AssessmentItemInputDto {
  @IsString()
  @IsNotEmpty()
  competencyCode!: string;

  @IsNumber()
  weight!: number;

  @IsNumber()
  targetLevel!: number;

  @IsNumber()
  @IsOptional()
  previousLevel?: number;

  @IsNumber()
  actualLevel!: number;

  @IsArray()
  @IsOptional()
  achievedBehaviors?: string[];

  @IsString()
  @IsOptional()
  notes?: string;
}

export class SaveAssessmentDto {
  @IsString()
  @IsOptional()
  formCode?: string;

  @IsString()
  @IsOptional()
  issueVersion?: string;

  @IsString()
  @IsOptional()
  issueDate?: string;

  @IsString()
  @IsNotEmpty()
  period!: string;

  @IsString()
  @IsNotEmpty()
  employeeCode!: string;

  @IsString()
  @IsNotEmpty()
  employeeName!: string;

  @IsString()
  @IsOptional()
  departmentName?: string;

  @IsString()
  @IsOptional()
  positionName?: string;

  @IsString()
  @IsOptional()
  blockName?: string;

  @IsString()
  @IsOptional()
  gradeCode?: string;

  @IsArray()
  items!: AssessmentItemInputDto[];

  @IsString()
  @IsOptional()
  deptHeadNote?: string;

  @IsString()
  @IsOptional()
  managerNote?: string;

  @IsString()
  @IsOptional()
  hrNote?: string;

  @IsString()
  @IsOptional()
  status?: string;

  @IsBoolean()
  @IsOptional()
  applyToInsurance?: boolean;
}
