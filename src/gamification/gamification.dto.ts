import { Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class SyncMonthDto {
  @IsOptional()
  @IsString()
  month?: string;
}

export class OpenChestDto {
  @Type(() => Number)
  @IsInt()
  machineUserId!: number;

  @IsString()
  workDate!: string;
}

export class ClaimMilestoneDto {
  @Type(() => Number)
  @IsInt()
  machineUserId!: number;

  @IsString()
  monthPeriod!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  milestoneIndex!: number;
}

export class HatchEggDto {
  @Type(() => Number)
  @IsInt()
  machineUserId!: number;

  @IsIn(['common', 'silver', 'gold'])
  eggType!: 'common' | 'silver' | 'gold';

  @IsOptional()
  @IsBoolean()
  useCoins?: boolean;
}

export class PetActionDto {
  @Type(() => Number)
  @IsInt()
  machineUserId!: number;
}

export class CustomizePetDto {
  @Type(() => Number)
  @IsInt()
  machineUserId!: number;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  customName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  colorVariant?: string;
}
