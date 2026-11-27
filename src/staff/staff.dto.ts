import { IsBoolean, IsEmail, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';

export class CreateStaffDto {
  @IsString() @Length(2, 120) displayName: string;

  /** Optional; generated from the name when empty (e.g. "dr-sara" + 3 letters). Lower-cased, unique on the platform. */
  @IsOptional() @IsString() @Length(3, 40) username?: string;

  /** Optional; a random password is generated and shown once when empty. */
  @IsOptional() @IsString() @Length(8, 128) password?: string;

  @IsOptional() @IsString() @Length(6, 30) phone?: string;
  @IsOptional() @IsEmail() @MaxLength(200) email?: string;

  /** Give admin rights inside the center right away. */
  @IsOptional() @IsBoolean() isAdmin?: boolean;

  /** Platform owner only. */
  @IsOptional() @IsUUID() centerId?: string;
}

export class DeleteStaffDto {
  /** Required when the specialist still follows children: they all move to this specialist. */
  @IsOptional() @IsUUID() reassignToId?: string;
}

export class StaffResetPasswordDto {
  @IsOptional() @IsString() @Length(8, 128) newPassword?: string;
}
