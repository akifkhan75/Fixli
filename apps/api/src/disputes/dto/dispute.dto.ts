import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

export const DISPUTE_CATEGORIES = ['PAYMENT', 'QUALITY', 'DAMAGE', 'NO_SHOW', 'PRICE', 'BEHAVIOUR', 'OTHER'] as const;

export class CreateDisputeDto {
  @IsString() @IsNotEmpty() @MaxLength(64)
  jobRequestId: string;

  @IsOptional() @IsIn(DISPUTE_CATEGORIES)
  category?: (typeof DISPUTE_CATEGORIES)[number];

  @IsString() @IsNotEmpty() @MaxLength(120)
  reason: string;

  @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  /** Amount in dispute, integer minor units. */
  @IsOptional() @IsInt() @Min(0) @Max(100_000_000)
  amountHeld?: number;

  /** Your own JOB_PHOTO upload ids (never storage keys). */
  @IsOptional() @IsArray() @ArrayMaxSize(6) @IsString({ each: true }) @MaxLength(64, { each: true })
  evidenceUploadIds?: string[];
}

export const DISPUTE_STATUSES = ['OPEN', 'IN_REVIEW', 'APPEALED', 'RESOLVED', 'CLOSED'] as const;

export class DisputeListQuery {
  /** One status, or OPEN_ALL for everything still to be decided. */
  @IsOptional() @IsIn([...DISPUTE_STATUSES, 'OPEN_ALL']) status?: string;
  @IsOptional() @IsIn(DISPUTE_CATEGORIES) category?: (typeof DISPUTE_CATEGORIES)[number];
  @IsOptional() @IsIn(['job', 'project']) kind?: 'job' | 'project';
  @IsOptional() @IsString() @MaxLength(64) cursor?: string;
}

export class AppealDto {
  @IsString() @MinLength(10) @MaxLength(2000)
  reason: string;
}

export class LedgerAdjustmentDto {
  /** Change in what the worker owes, minor units (+ more, − less). Needs finance.adjust. */
  @IsInt() @Min(-100_000_000) @Max(100_000_000)
  amount: number;

  @IsString() @MinLength(3) @MaxLength(300)
  note: string;
}

export class ResolveDisputeDto {
  @IsIn(['IN_REVIEW', 'RESOLVED', 'CLOSED'])
  status: 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';

  @IsOptional() @IsString() @MaxLength(2000)
  resolution?: string;

  /** For a payment dispute: the cash was paid after all (commission booked), or it wasn't. */
  @IsOptional() @IsIn(['CONFIRM', 'VOID'])
  paymentOutcome?: 'CONFIRM' | 'VOID';

  /** For a project stage dispute: pay the professional, refund the customer, or resume work. */
  @IsOptional() @IsIn(['RELEASE', 'REFUND', 'RESUME'])
  stageOutcome?: 'RELEASE' | 'REFUND' | 'RESUME';

  @IsOptional() @ValidateNested() @Type(() => LedgerAdjustmentDto)
  ledgerAdjustment?: LedgerAdjustmentDto;
}
