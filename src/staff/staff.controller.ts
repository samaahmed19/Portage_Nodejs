import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query,
} from '@nestjs/common';
import { CenterAdminOnly, ClientIp, CurrentUser, Roles } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { ProfileService } from '../profile/profile.service';
import { ReplaceContactsDto, UpdateProfileDto } from '../profile/profile.dto';
import { StaffService } from './staff.service';
import { CreateStaffDto, DeleteStaffDto, StaffResetPasswordDto } from './staff.dto';

const Uuid = new ParseUUIDPipe();

/** Specialists and admins of a center. Center admins and the platform owner only. */
@Controller('staff')
@Roles('platform_owner', 'center_admin', 'specialist')
@CenterAdminOnly()
export class StaffController {
  constructor(
    private readonly staff: StaffService,
    private readonly profile: ProfileService,
  ) {}

  @Get()
  list(@CurrentUser() u: AuthUser, @Query('centerId') centerId?: string) {
    return this.staff.list(u, centerId);
  }

  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateStaffDto, @ClientIp() ip?: string) {
    return this.staff.create(u, dto, ip);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.staff.get(u, id);
  }

  @Patch(':id/profile')
  updateProfile(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: UpdateProfileDto, @ClientIp() ip?: string) {
    return this.profile.update(u, id, dto, ip);
  }

  @Put(':id/contacts')
  contacts(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: ReplaceContactsDto, @ClientIp() ip?: string) {
    return this.profile.replaceContacts(u, id, dto, ip);
  }

  /** Body: { reassignToId } when the specialist still follows children. */
  @Delete(':id')
  @HttpCode(204)
  async remove(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: DeleteStaffDto, @ClientIp() ip?: string): Promise<void> {
    await this.staff.remove(u, id, dto ?? {}, ip);
  }

  @Post(':id/admin')
  @HttpCode(200)
  grantAdmin(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.staff.setAdmin(u, id, true, ip);
  }

  @Delete(':id/admin')
  revokeAdmin(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.staff.setAdmin(u, id, false, ip);
  }

  @Post(':id/reset-password')
  @HttpCode(200)
  resetPassword(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @Body() dto: StaffResetPasswordDto, @ClientIp() ip?: string) {
    return this.staff.resetPassword(u, id, dto, ip);
  }

  @Get(':id/sessions')
  sessions(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string) {
    return this.staff.listSessions(u, id);
  }

  @Post(':id/sessions/revoke-all')
  revokeAll(@CurrentUser() u: AuthUser, @Param('id', Uuid) id: string, @ClientIp() ip?: string) {
    return this.staff.revokeAllSessions(u, id, ip);
  }
}
