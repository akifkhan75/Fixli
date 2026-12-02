import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsLatitude, IsLongitude, IsObject, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength, ValidateNested,
} from 'class-validator';
import { QUESTION_TYPES, RISK_LEVELS } from '../../marketplace/rules';

const CREDENTIALS = ['ID', 'SELFIE', 'TRADE_LICENSE', 'INSURANCE'] as const;

/** Words in each language; English is required where this is used for display. */
export class TrDto {
  @IsString() @MinLength(1) @MaxLength(500) en: string;
  @IsOptional() @IsString() @MaxLength(500) ur?: string;
  @IsOptional() @IsString() @MaxLength(500) ar?: string;
}

export class CategoryControlsDto {
  @IsOptional() @IsIn(RISK_LEVELS) riskLevel?: (typeof RISK_LEVELS)[number];
  @IsOptional() @IsArray() @ArrayUnique() @IsIn(CREDENTIALS, { each: true }) requiredCredentials?: (typeof CREDENTIALS)[number][];
  /** Empty object removes the tips. */
  @IsOptional() @IsObject() safetyTips?: Record<string, string>;
}

class OptionDto {
  @IsString() @Matches(/^[a-z0-9_]{1,40}$/) value: string;
  @ValidateNested() @Type(() => TrDto) label: TrDto;
}

export class QuestionDto {
  @IsString() @Matches(/^[a-z][a-z0-9_]{1,40}$/) key: string;
  @IsIn(QUESTION_TYPES) type: (typeof QUESTION_TYPES)[number];
  @IsOptional() @IsString() @MaxLength(64) issueCode?: string;
  @ValidateNested() @Type(() => TrDto) label: TrDto;
  @IsOptional() @IsArray() @ArrayMaxSize(12) @ValidateNested({ each: true }) @Type(() => OptionDto) options?: OptionDto[];
  @IsOptional() @IsBoolean() required?: boolean;
  @IsOptional() @IsInt() @Min(0) @Max(1000) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class ServiceAreaDto {
  @IsString() @Matches(/^[A-Z]{2}$/) countryCode: string;
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsString() @MinLength(2) @MaxLength(60) city: string;
  @IsLatitude() latitude: number;
  @IsLongitude() longitude: number;
  @IsInt() @Min(1) @Max(500) radiusKm: number;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) categoryIds?: string[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class EmergencyClassDto {
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(5) @IsString({ each: true }) @MaxLength(80, { each: true }) categoryNames: string[];
  @IsOptional() @IsInt() @Min(30) @Max(900) acceptSeconds?: number;
}
