import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ADMIN_ROLES, AdminRole } from '../../common/auth/permissions';

export class VerificationQueryDto {
  @IsOptional() @IsIn(['SUBMITTED', 'APPROVED', 'REJECTED', 'NEEDS_INFO', 'EXPIRED']) status?: 'SUBMITTED' | 'APPROVED' | 'REJECTED' | 'NEEDS_INFO' | 'EXPIRED';
  @IsOptional() @IsIn(['ID', 'SELFIE', 'TRADE_LICENSE', 'INSURANCE']) type?: 'ID' | 'SELFIE' | 'TRADE_LICENSE' | 'INSURANCE';
  /** Approved documents that run out within 30 days (instead of a status). */
  @IsOptional() @IsIn(['true']) expiring?: string;
  @IsOptional() @IsInt() @Min(1) @Max(50) limit?: number;
  @IsOptional() @IsString() @MaxLength(64) cursor?: string;
}

export class VerificationDecisionDto {
  @IsIn(['APPROVE', 'REJECT', 'NEEDS_INFO']) decision: 'APPROVE' | 'REJECT' | 'NEEDS_INFO';
  /** Required for REJECT / NEEDS_INFO: shown to the worker in plain language. */
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
  /** When approving: the date on the document. Required for licences and insurance. */
  @IsOptional() @IsDateString() expiresAt?: string;
}

export class ActionReasonDto {
  @IsString() @MinLength(3) @MaxLength(500)
  reason: string;
}

export class PageQueryDto {
  @IsOptional() @IsInt() @Min(0) @Max(100_000) skip?: number;
}

export class UserSearchDto {
  @IsOptional() @IsString() @MaxLength(100) @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;
  @IsOptional() @IsIn(['customer', 'worker', 'admin']) type?: 'customer' | 'worker' | 'admin';
  @IsOptional() @IsIn(['ACTIVE', 'SUSPENDED', 'DELETED']) status?: 'ACTIVE' | 'SUSPENDED' | 'DELETED';
  @IsOptional() @IsString() @MaxLength(64) cursor?: string;
}

export const JOB_STATUSES = ['CREATED', 'MATCHES_FOUND', 'AWAITING_WORKER', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'IN_PROGRESS', 'AWAITING_CONFIRMATION', 'COMPLETED', 'CANCELLED'] as const;
export class JobListQueryDto {
  @IsOptional() @IsIn(JOB_STATUSES) status?: (typeof JOB_STATUSES)[number];
  /** Job id (or its last characters), or the customer's or professional's name. */
  @IsOptional() @IsString() @MaxLength(100) @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  q?: string;
  /** Only jobs that are running late. */
  @IsOptional() @IsIn(['true']) delayed?: string;
  @IsOptional() @IsString() @MaxLength(64) cursor?: string;
}

export class IncidentQueryDto extends PageQueryDto {
  @IsOptional() @IsIn(['OPEN', 'INVESTIGATING', 'RESOLVED']) status?: string;
}

export class SetRolesDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(ADMIN_ROLES.length) @IsIn(ADMIN_ROLES, { each: true })
  roles: AdminRole[];
}
