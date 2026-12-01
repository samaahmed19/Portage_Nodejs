import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService } from '../database/db.service';
import { AccountsService } from '../accounts/accounts.service';
import { SessionsService } from '../accounts/sessions.service';
import { AuditService } from '../audit/audit.service';
import { AppError, badRequest, invalidCredentials, notFound } from '../common/errors/app-error';
import { AuthUser, Role } from '../common/auth/auth-user';
import { classifyIdentifier, toLatinDigits } from '../common/text/contacts';
import { isValidUsername, normalizeUsername } from '../common/text/username';
import { uuidv7 } from '../common/text/ids';
import { ChangePasswordDto, LoginDto } from './auth.dto';
import { ShowcaseService } from '../bootstrap/showcase.service';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 10;

interface LoginRow {
  id: string;
  center_id: string | null;
  role: Role;
  password_hash: string;
  status: string;
  locked_until: Date | null;
  failed_logins: number;
  center_status: string | null;
  center_deleted: Date | null;
}

export interface MeView {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  isAdmin: boolean;
  isMainAdmin: boolean;
  isGuest: boolean;
  locale: 'ar' | 'en';
  theme: 'system' | 'light' | 'dark';
  photoVersion: number;
  hasPhoto: boolean;
  usesDefaultPassword: boolean;
  center: { id: string; name: string; code: string } | null;
  child: { specialistId: string; specialistName: string; profileComplete: boolean } | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DbService,
    private readonly jwt: JwtService,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly showcase: ShowcaseService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  /**
   * "Explore as guest": a 24-hour read-only session on the showcase center. Many people can be guests
   * at the same time; each device gets its own session.
   */
  async guestLogin(dto: { deviceId?: string; deviceName?: string; platform?: string }, meta: { ip?: string; userAgent?: string }) {
    if (!this.env.guestEnabled) throw new AppError(403, 'GUEST_DISABLED', 'Guest mode is turned off');
    const guestId = await this.showcase.ensure();
    const center = await this.db.one<{ center_id: string }>('SELECT center_id FROM users WHERE id = $1', [guestId]);
    const sessionId = uuidv7();
    const ttlSeconds = 24 * 3_600;
    const deviceId = dto.deviceId || randomUUID();
    await this.db.exec(
      `INSERT INTO user_sessions (id, user_id, center_id, device_id, device_name, platform, ip, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() + interval '24 hours')`,
      [sessionId, guestId, center?.center_id ?? null, deviceId, dto.deviceName ?? null, dto.platform ?? null, meta.ip ?? null,
        meta.userAgent?.slice(0, 300) ?? null],
    );
    await this.audit.log({ centerId: center?.center_id, actorId: guestId, action: 'auth.guest_login', entity: 'session', entityId: sessionId, ip: meta.ip });
    const token = await this.jwt.signAsync({ sub: guestId, sid: sessionId }, { expiresIn: ttlSeconds });
    return { token, expiresAt: new Date(Date.now() + ttlSeconds * 1000), deviceId, user: await this.me(guestId) };
  }

  async login(dto: LoginDto, meta: { ip?: string; userAgent?: string }) {
    const id = classifyIdentifier(dto.identifier);
    const select = `SELECT u.id, u.center_id, u.role, u.password_hash, u.status, u.locked_until, u.failed_logins,
                           c.status AS center_status, c.deleted_at AS center_deleted
                      FROM users u LEFT JOIN centers c ON c.id = u.center_id`;
    const byUsername = (v: string) => this.db.one<LoginRow>(`${select} WHERE u.username = $1 AND u.deleted_at IS NULL`, [v]);
    let user =
      id.kind === 'username'
        ? await byUsername(id.value)
        : await this.db.one<LoginRow>(
            `${select} JOIN user_contacts uc ON uc.user_id = u.id
              WHERE uc.normalized = $1 AND uc.login_enabled AND u.deleted_at IS NULL`,
            [id.value],
          );
    // Phase 8 fix: a username chosen by hand can look like a phone number ("12345678"); when no sign-in
    // contact matches, try it as a username too, so typed usernames work like generated ones.
    if (!user && id.kind === 'phone') {
      const typed = normalizeUsername(toLatinDigits(dto.identifier));
      if (isValidUsername(typed)) user = await byUsername(typed);
    }

    if (!user) {
      await this.accounts.verifyPassword(dto.password, this.accounts.dummyHash);
      await this.audit.log({ action: 'auth.login_failed', entity: 'user', meta: { reason: 'unknown', kind: id.kind }, ip: meta.ip });
      throw invalidCredentials();
    }

    const locked = user.locked_until && user.locked_until.getTime() > Date.now();
    const passwordOk = await this.accounts.verifyPassword(dto.password, user.password_hash);

    // Same answer for: wrong password, locked account, disabled account (no account enumeration).
    if (locked || !passwordOk || user.status !== 'active') {
      if (!locked && !passwordOk) {
        const failed = user.failed_logins + 1;
        if (failed >= MAX_FAILED_LOGINS) {
          await this.db.exec(
            'UPDATE users SET failed_logins = 0, locked_until = now() + make_interval(mins => $2) WHERE id = $1',
            [user.id, LOCK_MINUTES],
          );
        } else {
          await this.db.exec('UPDATE users SET failed_logins = $2 WHERE id = $1', [user.id, failed]);
        }
      }
      await this.audit.log({
        centerId: user.center_id, actorId: user.id, action: 'auth.login_failed', entity: 'user', entityId: user.id,
        meta: { reason: locked ? 'locked' : !passwordOk ? 'password' : 'disabled' }, ip: meta.ip,
      });
      throw invalidCredentials();
    }

    if (user.role !== 'platform_owner' && (user.center_deleted || user.center_status !== 'active')) {
      throw new AppError(403, 'CENTER_SUSPENDED', 'This center is not active');
    }

    const deviceId = dto.deviceId || randomUUID();
    const ttlSeconds = user.role === 'child' ? this.env.childTokenDays * 86_400 : this.env.staffTokenHours * 3_600;
    const sessionId = uuidv7();
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    await this.db.tx(async (tx) => {
      await this.db.exec('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = now() WHERE id = $1', [user.id], tx);
      // Signing in again on the same device replaces that device's old session.
      await this.db.exec(
        `UPDATE user_sessions SET revoked_at = now(), revoked_reason = 'replaced'
          WHERE user_id = $1 AND device_id = $2 AND revoked_at IS NULL`,
        [user.id, deviceId],
        tx,
      );
      // Keep at most N devices: the least recently used ones are signed out.
      await this.db.exec(
        `UPDATE user_sessions SET revoked_at = now(), revoked_reason = 'device_limit'
          WHERE id IN (
            SELECT id FROM user_sessions
             WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
             ORDER BY last_seen_at DESC
             OFFSET $2)`,
        [user.id, Math.max(this.env.maxDevicesPerUser - 1, 0)],
        tx,
      );
      await this.db.exec(
        `INSERT INTO user_sessions (id, user_id, center_id, device_id, device_name, platform, ip, user_agent, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [sessionId, user.id, user.center_id, deviceId, dto.deviceName ?? null, dto.platform ?? null, meta.ip ?? null,
          meta.userAgent?.slice(0, 300) ?? null, expiresAt],
        tx,
      );
      await this.audit.log({ centerId: user.center_id, actorId: user.id, action: 'auth.login', entity: 'session', entityId: sessionId, meta: { kind: id.kind }, ip: meta.ip }, tx);
    });

    const token = await this.jwt.signAsync({ sub: user.id, sid: sessionId }, { expiresIn: ttlSeconds });
    return { token, expiresAt, deviceId, user: await this.me(user.id) };
  }

  async logout(u: AuthUser, ip?: string): Promise<void> {
    await this.sessions.revoke(u.id, u.sessionId, 'logout').catch(() => undefined);
    await this.audit.log({ centerId: u.centerId, actorId: u.id, action: 'auth.logout', entity: 'session', entityId: u.sessionId, ip });
  }

  async me(userId: string): Promise<MeView> {
    const r = await this.db.one<{
      id: string; username: string; display_name: string; role: Role; is_admin: boolean; is_main_admin: boolean; is_guest: boolean;
      locale: 'ar' | 'en'; theme: 'system' | 'light' | 'dark'; photo_version: number; photo_path: string | null;
      uses_default_password: boolean; center_id: string | null; center_name: string | null; center_code: string | null;
      specialist_id: string | null; specialist_name: string | null; profile_completed_at: Date | null;
    }>(
      `SELECT u.id, u.username, u.display_name, u.role, u.is_admin, u.is_main_admin, u.is_guest, u.locale, u.theme,
              u.photo_version, u.photo_path, u.uses_default_password,
              c.id AS center_id, c.name AS center_name, c.code AS center_code,
              ch.specialist_id, sp.display_name AS specialist_name, ch.profile_completed_at
         FROM users u
         LEFT JOIN centers c ON c.id = u.center_id
         LEFT JOIN children ch ON ch.user_id = u.id
         LEFT JOIN users sp ON sp.id = ch.specialist_id
        WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [userId],
    );
    if (!r) throw notFound('Account');
    return {
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      role: r.role,
      isAdmin: r.is_admin,
      isMainAdmin: r.is_main_admin,
      isGuest: r.is_guest,
      locale: r.locale,
      theme: r.theme,
      photoVersion: r.photo_version,
      hasPhoto: !!r.photo_path,
      usesDefaultPassword: r.uses_default_password,
      center: r.center_id ? { id: r.center_id, name: r.center_name!, code: r.center_code! } : null,
      child: r.specialist_id
        ? { specialistId: r.specialist_id, specialistName: r.specialist_name ?? '', profileComplete: !!r.profile_completed_at }
        : null,
    };
  }

  /** Changing your own password keeps this device signed in and signs out the others. */
  async changePassword(u: AuthUser, dto: ChangePasswordDto, ip?: string): Promise<void> {
    const row = await this.db.one<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [u.id]);
    if (!row || !(await this.accounts.verifyPassword(dto.currentPassword, row.password_hash))) {
      throw badRequest('WRONG_PASSWORD', 'The current password is not correct', { currentPassword: 'wrong' });
    }
    this.accounts.assertStrongPassword(dto.newPassword);
    await this.db.tx(async (tx) => {
      await this.accounts.setPassword(u.id, dto.newPassword, { usesDefault: dto.newPassword === this.accounts.childDefaultPassword, keepSessionId: u.sessionId }, tx);
      await this.audit.log({ centerId: u.centerId, actorId: u.id, action: 'auth.password_changed', entity: 'user', entityId: u.id, ip }, tx);
    });
  }
}
