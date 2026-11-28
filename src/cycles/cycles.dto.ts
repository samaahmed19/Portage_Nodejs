import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ScopeQueryDto {
  @IsOptional() @IsUUID() specialistId?: string;
  @IsOptional() @IsUUID() centerId?: string;
}

export class SessionsQueryDto extends ScopeQueryDto {
  @IsOptional() @IsDateString({ strict: true }) from?: string;
  @IsOptional() @IsDateString({ strict: true }) to?: string;
}

export class UpdateSessionDto {
  @IsOptional() @IsIn(['scheduled', 'done', 'missed', 'cancelled']) status?: string;
  @IsOptional() @IsDateString() scheduledAt?: string;
  /** Moves the later sessions of the cycle that are still scheduled by the same amount. */
  @IsOptional() @IsBoolean() shiftFollowing?: boolean;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(10) @Max(240) durationMin?: number;
}

export class GenerateSessionsDto {
  @IsOptional() @IsDateString() firstAt?: string;
}

export class DashboardLayoutDto {
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) order?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(30) @IsString({ each: true }) hidden?: string[];
}
