import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, Matches, MaxLength, ValidateNested,
} from 'class-validator';

export const DEV_GROUPS = ['supervisor', 'co_supervisor', 'student', 'other'] as const;
/** Card colours are names of the app's theme tokens, never raw colour values. */
export const DEV_COLORS = ['teal', 'sea', 'sun', 'sage', 'sand'] as const;
export const DEV_LINK_TYPES = ['whatsapp', 'phone', 'email', 'linkedin', 'github', 'facebook', 'website'] as const;

export class DevLinkDto {
  @IsIn(DEV_LINK_TYPES as unknown as string[]) type: (typeof DEV_LINK_TYPES)[number];
  @IsString() @MaxLength(200) value: string;
  @IsOptional() @IsString() @MaxLength(60) label?: string;
}

export class DevMemberDto {
  /** Stable id chosen by the app (lower-case letters, digits, dash); the photo is kept under it. */
  @IsString() @Matches(/^[a-z0-9-]{1,40}$/) id: string;
  @IsIn(DEV_GROUPS as unknown as string[]) group: (typeof DEV_GROUPS)[number];
  @IsString() @MaxLength(120) nameAr: string;
  @IsString() @MaxLength(120) nameEn: string;
  @IsOptional() @IsString() @MaxLength(80) roleAr?: string;
  @IsOptional() @IsString() @MaxLength(80) roleEn?: string;
  @IsOptional() @IsString() @MaxLength(400) bioAr?: string;
  @IsOptional() @IsString() @MaxLength(400) bioEn?: string;
  @IsOptional() @IsString() @MaxLength(20) studentId?: string;
  @IsOptional() @IsString() @MaxLength(20) dept?: string;
  @IsOptional() @IsIn(DEV_COLORS as unknown as string[]) color?: (typeof DEV_COLORS)[number];
  @IsArray() @ArrayMaxSize(8) @ValidateNested({ each: true }) @Type(() => DevLinkDto) links: DevLinkDto[];
}

export class SaveDevTeamDto {
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => DevMemberDto) members: DevMemberDto[];
}
