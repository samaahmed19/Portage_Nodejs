import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { ProfileService } from '../profile/profile.service';
import { ReplaceContactsDto, UpdateProfileDto } from '../profile/profile.dto';
import { ChildrenService } from './children.service';
import { AssignSpecialistDto, CreateChildDto, ListChildrenQuery, ResetPasswordDto } from './children.dto';

const Uuid = new ParseUUIDPipe();

@Controller('children')
@Roles('platform_owner', 'center_admin', 'specialist')
export class ChildrenController {
  constructor(
    private readonly children: ChildrenService,
    private readonly profile: ProfileService,
  ) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query() q: ListChildrenQuery) {
    return this.children.list(u, q);
  }

  /** Name + age are required; returns the generated username and default password once. */
  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateChildDto, @ClientIp() ip?: string) {
    return this.children.create(u, dto, ip);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.children.get(u, id);
  }

  @Patch(':id/profile')
  async updateProfile(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: UpdateProfileDto, @ClientIp() ip?: string) {
    await this.profile.childRef(id);
    return this.profile.update(u, id, dto, ip);
  }

  @Put(':id/contacts')
  async replaceContacts(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: ReplaceContactsDto, @ClientIp() ip?: string) {
    await this.profile.childRef(id);
    return this.profile.replaceContacts(u, id, dto, ip);
  }

  @Post(':id/photo')
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 2 * 1024 * 1024 + 1, files: 1 } }))
  async setPhoto(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @UploadedFile() file: Express.Multer.File | undefined, @ClientIp() ip?: string) {
    await this.profile.childRef(id);
    return this.profile.setPhoto(u, id, file, ip);
  }

  @Patch(':id/specialist')
  assign(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: AssignSpecialistDto, @ClientIp() ip?: string) {
    return this.children.assignSpecialist(u, id, dto, ip);
  }

  @Post(':id/reset-password')
  @HttpCode(200)
  resetPassword(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: ResetPasswordDto, @ClientIp() ip?: string) {
    return this.children.resetPassword(u, id, dto, ip);
  }

  @Get(':id/sessions')
  sessions(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.children.listSessions(u, id);
  }

  @Delete(':id/sessions/:sessionId')
  @HttpCode(204)
  async revokeSession(
    @CurrentUser() u: AuthUser,
    @Param('id', Uuid) id: string,
    @Param('sessionId', Uuid) sessionId: string,
    @ClientIp() ip?: string,
  ): Promise<void> {
    await this.children.revokeSession(u, id, sessionId, ip);
  }

  @Post(':id/sessions/revoke-all')
  revokeAll(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.children.revokeAllSessions(u, id, ip);
  }
}
