import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { PlatformService } from './platform.service';
import {
  CreateCenterDto, ListAccountsQuery, MoveAccountDto, PlatformResetPasswordDto, SetStatusDto, UpdateCenterDto,
} from './platform.dto';

const Uuid = new ParseUUIDPipe();

/**
 * Platform owner console. Creating staff or children for any center uses POST /staff and
 * POST /children with centerId / specialistId (the owner may target any center).
 */
@Controller('platform')
@Roles('platform_owner')
export class PlatformController {
  constructor(private readonly platform: PlatformService) {}

  @Get('centers')
  centers() {
    return this.platform.listCenters();
  }

  @Post('centers')
  createCenter(@CurrentUser() u: AuthUser, @Body() dto: CreateCenterDto, @ClientIp() ip?: string) {
    return this.platform.createCenter(u, dto, ip);
  }

  @Patch('centers/:id')
  updateCenter(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: UpdateCenterDto, @ClientIp() ip?: string) {
    return this.platform.updateCenter(u, id, dto, ip);
  }

  @Post('centers/:id/backup-admin/reset')
  @HttpCode(200)
  resetBackup(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.platform.resetBackupAdmin(u, id, ip);
  }

  @Get('accounts')
  accounts(@Query() q: ListAccountsQuery) {
    return this.platform.listAccounts(q);
  }

  @Patch('accounts/:id/move')
  move(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: MoveAccountDto, @ClientIp() ip?: string) {
    return this.platform.moveAccount(u, id, dto, ip);
  }

  @Patch('accounts/:id/status')
  status(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: SetStatusDto, @ClientIp() ip?: string) {
    return this.platform.setStatus(u, id, dto, ip);
  }

  @Post('accounts/:id/reset-password')
  @HttpCode(200)
  resetPassword(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: PlatformResetPasswordDto, @ClientIp() ip?: string) {
    return this.platform.resetPassword(u, id, dto, ip);
  }
}
