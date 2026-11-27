import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, Length, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { DOMAIN_IDS } from '../common/portage/catalog-rules';

export class ActivityDto {
  @IsIn(DOMAIN_IDS as unknown as string[]) domainId: string;
  /** Empty = after the last activity of the domain. An existing number pushes the following ones down. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(9999) itemNo?: number;
  @IsOptional() @IsString() @MaxLength(60) ageLabel?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(216) ageFromMonths: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(216) ageToMonths: number;
  @IsString() @Length(1, 1000) textAr: string;
  @IsOptional() @IsString() @MaxLength(1000) textEn?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class UpdateActivityDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(9999) itemNo?: number;
  @IsOptional() @IsString() @MaxLength(60) ageLabel?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(216) ageFromMonths?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(216) ageToMonths?: number;
  @IsOptional() @IsString() @Length(1, 1000) textAr?: string;
  @IsOptional() @IsString() @MaxLength(1000) textEn?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class UpdateDomainDto {
  @IsOptional() @IsString() @Length(1, 80) nameAr?: string;
  @IsOptional() @IsString() @Length(1, 80) nameEn?: string;
  @IsOptional() @IsBoolean() inAssessment?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(100) sortOrder?: number;
}

export class ImportRowDto {
  @IsIn(DOMAIN_IDS as unknown as string[]) domainId: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(9999) itemNo: number;
  @IsOptional() @IsString() @MaxLength(60) ageLabel?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(216) ageFromMonths: number;
  @Type(() => Number) @IsInt() @Min(0) @Max(216) ageToMonths: number;
  @IsString() @Length(1, 1000) textAr: string;
  @IsOptional() @IsString() @MaxLength(1000) textEn?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class ImportCommitDto {
  /** replace: the file becomes the whole catalog · merge: same domain+number updated, new ones added. */
  @IsIn(['replace', 'merge']) mode: 'replace' | 'merge';

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5000)
  @ValidateNested({ each: true })
  @Type(() => ImportRowDto)
  rows: ImportRowDto[];
}

export class ListActivitiesQuery {
  @IsOptional() @IsIn(DOMAIN_IDS as unknown as string[]) domainId?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(216) maxAgeMonths?: number;
}
