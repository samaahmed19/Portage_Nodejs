import { IsIn, IsOptional, IsString, IsUUID, Length, Matches, MaxLength } from 'class-validator';

export class CreateCenterDto {
  @IsString() @Length(2, 120) name: string;

  /** Short code, lower-case letters/digits/dashes; used in the backup admin username (sys-<code>). */
  @IsString() @Matches(/^[a-z0-9][a-z0-9-]{1,29}$/) code: string;

  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;

  /** The center's main admin. */
  @IsString() @Length(2, 120) adminName: string;
  @IsOptional() @IsString() @Length(3, 40) adminUsername?: string;
  @IsOptional() @IsString() @Length(8, 128) adminPassword?: string;
}

export class UpdateCenterDto {
  @IsOptional() @IsString() @Length(2, 120) name?: string;
  @IsOptional() @IsIn(['active', 'suspended']) status?: 'active' | 'suspended';
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
}

export class ListAccountsQuery {
  @IsOptional() @IsUUID() centerId?: string;
  @IsOptional() @IsIn(['platform_owner', 'center_admin', 'specialist', 'child']) role?: string;
  @IsOptional() @IsString() @MaxLength(100) q?: string;
}

export class MoveAccountDto {
  /** Target center. */
  @IsUUID() centerId: string;
  /** For a child: the specialist in the target center who will follow it. */
  @IsOptional() @IsUUID() specialistId?: string;
}

export class SetStatusDto {
  @IsIn(['active', 'disabled']) status: 'active' | 'disabled';
}

export class PlatformResetPasswordDto {
  @IsOptional() @IsString() @Length(8, 128) newPassword?: string;
}
