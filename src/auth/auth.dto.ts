import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  /** Username, phone or email (phones/emails only once enabled for sign-in). */
  @IsString()
  @Length(2, 200)
  identifier: string;

  @IsString()
  @Length(1, 128)
  password: string;

  /** A stable random id the app keeps per installation (identifies the device in "connected devices"). */
  @IsOptional()
  @IsString()
  @Length(8, 100)
  deviceId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  deviceName?: string;

  @IsOptional()
  @IsIn(['android', 'ios', 'web', 'windows', 'macos', 'linux', 'other'])
  platform?: string;
}

export class ChangePasswordDto {
  @IsString()
  @Length(1, 128)
  currentPassword: string;

  @IsString()
  @Length(8, 128)
  newPassword: string;
}

export class GuestDto {
  @IsOptional() @IsString() @Length(8, 100) deviceId?: string;
  @IsOptional() @IsString() @MaxLength(100) deviceName?: string;
  @IsOptional() @IsIn(['android', 'ios', 'web', 'windows', 'macos', 'linux', 'other']) platform?: string;
}
