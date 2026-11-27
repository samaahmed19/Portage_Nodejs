import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { ClientIp, CurrentUser, Public } from '../common/auth/decorators';
import type { AuthUser } from '../common/auth/auth-user';
import { SessionsService } from '../accounts/sessions.service';
import { AuditService } from '../audit/audit.service';
import { AuthService } from './auth.service';
import { ChangePasswordDto, GuestDto, LoginDto } from './auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  /** Sign in with username, or a phone/email enabled for sign-in. 20 attempts / 15 min per IP. */
  @Public()
  @Throttle({ default: { limit: 20, ttl: 15 * 60_000 } })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.auth.login(dto, { ip: req.ip, userAgent: req.headers['user-agent'] });
  }

  /** Explore the app read-only, without an account. 30 per 15 min per IP. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 15 * 60_000 } })
  @Post('guest')
  @HttpCode(200)
  guest(@Body() dto: GuestDto, @Req() req: Request) {
    return this.auth.guestLogin(dto, { ip: req.ip, userAgent: req.headers['user-agent'] });
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@CurrentUser() u: AuthUser, @ClientIp() ip?: string): Promise<void> {
    await this.auth.logout(u, ip);
  }

  @Get('me')
  me(@CurrentUser() u: AuthUser) {
    return this.auth.me(u.id);
  }

  @Throttle({ default: { limit: 10, ttl: 15 * 60_000 } })
  @Post('change-password')
  @HttpCode(204)
  async changePassword(@CurrentUser() u: AuthUser, @Body() dto: ChangePasswordDto, @ClientIp() ip?: string): Promise<void> {
    await this.auth.changePassword(u, dto, ip);
  }

  /** Connected devices of the signed-in account. */
  @Get('sessions')
  listSessions(@CurrentUser() u: AuthUser) {
    return this.sessions.listActive(u.id, u.sessionId);
  }

  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @ClientIp() ip?: string): Promise<void> {
    await this.sessions.revoke(u.id, id, 'signed_out_by_user');
    await this.audit.log({ centerId: u.centerId, actorId: u.id, action: 'auth.session_revoked', entity: 'session', entityId: id, ip });
  }

  @Post('sessions/revoke-others')
  async revokeOthers(@CurrentUser() u: AuthUser, @ClientIp() ip?: string) {
    const count = await this.sessions.revokeAll(u.id, 'signed_out_by_user', u.sessionId);
    await this.audit.log({ centerId: u.centerId, actorId: u.id, action: 'auth.sessions_revoked', entity: 'user', entityId: u.id, meta: { count }, ip });
    return { count };
  }
}
