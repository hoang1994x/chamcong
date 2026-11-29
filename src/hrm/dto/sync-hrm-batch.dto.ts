import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, ValidateNested } from 'class-validator';
import { SyncHrmEmployeeDto } from './sync-hrm-employee.dto';

export class SyncHrmBatchDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'employees must contain at least 1 employee' })
  @ValidateNested({ each: true })
  @Type(() => SyncHrmEmployeeDto)
  employees!: SyncHrmEmployeeDto[];
}
