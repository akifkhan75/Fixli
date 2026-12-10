import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CursorQuery } from './console.dto';

export class PayoutDto {
  /** Positive minor units, at most what Trova owes. */
  @IsInt() @Min(1) @Max(2_000_000_000) amount: number;
  @IsString() @MaxLength(32) rail: string;
  /** Transaction id from the wallet or bank. */
  @IsString() @MinLength(3) @MaxLength(64) @Matches(/^[\w\-./ ]+$/) reference: string;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
  /** Client-generated: a double click records it once. */
  @IsString() @MinLength(8) @MaxLength(64) idempotencyKey: string;
}

export class PayoutQuery extends CursorQuery {
  @IsOptional() @IsIn(['RECORDED', 'FAILED']) status?: 'RECORDED' | 'FAILED';
}

export class RefundDto {
  @IsInt() @Min(1) @Max(2_000_000_000) amount: number;
  @IsString() @MinLength(3) @MaxLength(300) reason: string;
  @IsString() @MinLength(8) @MaxLength(64) idempotencyKey: string;
}

export class RefundQuery extends CursorQuery {
  @IsOptional() @IsIn(['PENDING', 'SENT']) status?: 'PENDING' | 'SENT';
}

export class ChargebackDto {
  @IsInt() @Min(1) @Max(2_000_000_000) amount: number;
  @IsString() @MinLength(3) @MaxLength(300) reason: string;
  /** The provider's case number, what was sent to contest it, and so on. */
  @IsOptional() @IsString() @MaxLength(2000) evidence?: string;
}

export class ChargebackQuery extends CursorQuery {
  @IsOptional() @IsIn(['OPEN', 'WON', 'LOST']) status?: 'OPEN' | 'WON' | 'LOST';
}

export class ChargebackDecisionDto {
  @IsIn(['WON', 'LOST']) status: 'WON' | 'LOST';
  /** Lost after the money was released: does the professional pay it back? Must be answered then. */
  @IsOptional() @IsBoolean() chargeProfessional?: boolean;
  @IsString() @MinLength(3) @MaxLength(500) note: string;
}

export class ReconciliationQuery {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}
