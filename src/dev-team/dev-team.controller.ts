import { Body, Controller, Delete, Get, Param, Post, Put, Res, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { ClientIp, CurrentUser, Public, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { badRequest } from '../common/errors/app-error';
import { DevTeamService } from './dev-team.service';
import { SaveDevTeamDto } from './dev-team.dto';

const PHOTO_UPLOAD = FileInterceptor('photo', { limits: { fileSize: 2 * 1024 * 1024 + 1, files: 1 } });
const memberId = (v: string) => {
  if (!/^[a-z0-9-]{1,40}$/.test(v)) throw badRequest('INVALID_ID', 'Invalid id');
  return v;
};

/** Phase 7: the development team page. Anyone (even signed out) reads it; the platform owner edits it. */
@Controller('dev-team')
export class DevTeamController {
  constructor(private readonly team: DevTeamService) {}

  @Get()
  @Public()
  view() {
    return this.team.view();
  }

  @Put()
  @Roles('platform_owner')
  save(@CurrentUser() u: AuthUser, @Body() dto: SaveDevTeamDto, @ClientIp() ip?: string) {
    return this.team.save(u, dto, ip);
  }

  @Get('members/:memberId/photo')
  @Public()
  async photo(@Param('memberId') id: string, @Res() res: Response): Promise<void> {
    const { data, type } = await this.team.readPhoto(memberId(id));
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(data);
  }

  @Post('members/:memberId/photo')
  @Roles('platform_owner')
  @UseInterceptors(PHOTO_UPLOAD)
  setPhoto(@CurrentUser() u: AuthUser, @Param('memberId') id: string, @UploadedFile() file: Express.Multer.File | undefined, @ClientIp() ip?: string) {
    return this.team.setPhoto(u, memberId(id), file, ip);
  }

  @Delete('members/:memberId/photo')
  @Roles('platform_owner')
  removePhoto(@CurrentUser() u: AuthUser, @Param('memberId') id: string, @ClientIp() ip?: string) {
    return this.team.removePhoto(u, memberId(id), ip);
  }
}
