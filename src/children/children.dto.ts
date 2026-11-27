import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Length, Max, MaxLength, Min } from 'class-validator';

export class CreateChildDto {
  /** Required: the child's name as the specialist types it (usually Arabic). */
  @IsString() @Length(2, 120) fullName: string;

  /** Optional Latin spelling; used for the username instead of the automatic transliteration. */
  @IsOptional() @IsString() @MaxLength(120) nameEn?: string;

  @IsOptional() @IsString() @Length(6, 30) phone?: string;

  /** Required: age in years (0–18) and optional extra months (0–11). */
  @Type(() => Number) @IsInt() @Min(0) @Max(18) ageYears: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(11) ageMonths?: number;

  /** Admins and the platform choose the specialist; a specialist creating a child is the specialist. */
  @IsOptional() @IsUUID() specialistId?: string;

  /** Platform owner only: the center the child belongs to (taken from the specialist otherwise). */
  @IsOptional() @IsUUID() centerId?: string;
}

export class AssignSpecialistDto {
  @IsUUID() specialistId: string;
}

export class ResetPasswordDto {
  /** Leave empty to reset to the default child password. */
  @IsOptional() @IsString() @Length(8, 128) newPassword?: string;
}

export class ListChildrenQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsUUID() specialistId?: string;
  @IsOptional() @IsUUID() centerId?: string;
}
