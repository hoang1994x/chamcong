import {
  IsNotEmpty,
  IsNumber,
  IsString,
  IsOptional,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateApprovalStatusDto {
  @IsNotEmpty({ message: 'Request ID không được để trống' })
  @Type(() => Number)
  @IsNumber()
  request_id: number;

  @IsNotEmpty({ message: 'User ID không được để trống' })
  @Type(() => Number)
  @IsNumber()
  user_id: number;

  @IsNotEmpty({ message: 'Trạng thái phê duyệt không được để trống' })
  @IsIn(['approved', 'rejected', 'pending'], {
    message: 'Trạng thái không hợp lệ (approved, rejected, pending)',
  })
  status: 'approved' | 'rejected' | 'pending';

  @IsOptional()
  @IsString()
  note?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  approver_id?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  step?: number;
}

export class ForwardApprovalDto {
  @IsNotEmpty({ message: 'Request ID không được để trống' })
  @Type(() => Number)
  @IsNumber()
  request_id: number;

  @IsNotEmpty({ message: 'User ID hiện tại không được để trống' })
  @Type(() => Number)
  @IsNumber()
  user_id: number;

  @IsNotEmpty({ message: 'User ID mới không được để trống' })
  @Type(() => Number)
  @IsNumber()
  new_user_id: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  approver_id?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  step?: number;
}
