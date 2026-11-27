import {
  Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Put, Res, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ClientIp, CurrentUser } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { ProfileService } from './profile.service';
import { ReplaceContactsDto, UpdateProfileDto } from './profile.dto';

const PHOTO_UPLOAD = FileInterceptor('photo', { limits: { fileSize: 2 * 1024 * 1024 + 1, files: 1 } });

/** The signed-in account's own profile. */
@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  get(@CurrentUser() u: AuthUser) {
    return this.profile.view(u.id);
  }

  @Patch()
  update(@CurrentUser() u: AuthUser, @Body() dto: UpdateProfileDto, @ClientIp() ip?: string) {
    return this.profile.update(u, u.id, dto, ip);
  }

  @Put('contacts')
  contacts(@CurrentUser() u: AuthUser, @Body() dto: ReplaceContactsDto, @ClientIp() ip?: string) {
    return this.profile.replaceContacts(u, u.id, dto, ip);
  }

  @Post('photo')
  @UseInterceptors(PHOTO_UPLOAD)
  setPhoto(@CurrentUser() u: AuthUser, @UploadedFile() file: Express.Multer.File | undefined, @ClientIp() ip?: string) {
    return this.profile.setPhoto(u, u.id, file, ip);
  }

  @Delete('photo')
  removePhoto(@CurrentUser() u: AuthUser, @ClientIp() ip?: string) {
    return this.profile.removePhoto(u, u.id, ip);
  }
}

/** Photos of accounts the caller may see (self, own children, center staff for admins). */
@Controller('accounts')
export class AccountPhotoController {
  constructor(private readonly profile: ProfileService) {}

  @Get(':id/photo')
  async photo(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Res() res: Response): Promise<void> {
    const { data, type } = await this.profile.readPhoto(u, id);
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(data);
  }
}
