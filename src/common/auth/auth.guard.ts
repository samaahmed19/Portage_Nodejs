import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DbService } from '../../database/db.service';
import { AppError, forbidden } from '../errors/app-error';
import { ADMIN_ONLY, IS_PUBLIC, ROLES } from './decorators';
import { AuthUser, Role, isCenterAdmin, isPlatform } from './auth-user';

interface TokenPayload {
  sub: string;
  sid: string;
  iat: number;
}

interface Row {
  id: string;
  center_id: string | null;
  role: Role;
  is_admin: boolean;
  is_main_admin: boolean;
  is_hidden: boolean;
  is_guest: boolean;
  username: string;
  display_name: string;
  locale: 'ar' | 'en';
  status: string;
  sessions_valid_after: Date | null;
  center_status: string | null;
  center_deleted: Date | null;
  session_revoked: Date | null;
  session_expires: Date;
  session_last_seen: Date;
}

const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Please sign in again');

/**
 * Global guard. Every route needs a valid session unless it is @Public().
 * The token only carries the user id (sub) and session id (sid); the account, its role, its center
 * and the session are reloaded from the database on each request, so revoking a session, disabling
 * an account, resetting a password or suspending a center takes effect immediately.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly db: DbService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
    if (!token) throw unauthorized();

    let payload: TokenPayload;
    try {
      payload = await this.jwt.verifyAsync<TokenPayload>(token);
    } catch {
      throw unauthorized();
    }

    const row = await this.db.one<Row>(
      `SELECT u.id, u.center_id, u.role, u.is_admin, u.is_main_admin, u.is_hidden, u.is_guest, u.username,
              u.display_name, u.locale, u.status, u.sessions_valid_after,
              c.status AS center_status, c.deleted_at AS center_deleted,
              s.revoked_at AS session_revoked, s.expires_at AS session_expires, s.last_seen_at AS session_last_seen
         FROM users u
         JOIN user_sessions s ON s.id = $2 AND s.user_id = u.id
         LEFT JOIN centers c ON c.id = u.center_id
        WHERE u.id = $1 AND u.deleted_at IS NULL`,
      [payload.sub, payload.sid],
    );

    if (!row || row.status !== 'active' || row.session_revoked || row.session_expires.getTime() < Date.now()) {
      throw unauthorized();
    }
    if (row.sessions_valid_after && payload.iat * 1000 < row.sessions_valid_after.getTime()) {
      throw unauthorized();
    }
    if (row.role !== 'platform_owner' && (row.center_deleted || row.center_status !== 'active')) {
      throw new AppError(403, 'CENTER_SUSPENDED', 'This center is not active');
    }

    const user: AuthUser = {
      id: row.id,
      sessionId: payload.sid,
      centerId: row.center_id,
      role: row.role,
      isAdmin: row.is_admin,
      isMainAdmin: row.is_main_admin,
      isHidden: row.is_hidden,
      isGuest: row.is_guest,
      username: row.username,
      displayName: row.display_name,
      locale: row.locale,
    };
    req.user = user;

    // Guests explore read-only: anything but reading (and signing out) is refused.
    if (user.isGuest && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !String(req.path ?? req.url).endsWith('/auth/logout')) {
      throw new AppError(403, 'GUEST_READ_ONLY', 'Guests can look around but not change anything');
    }

    // "Last seen" for the devices list; written at most every 5 minutes per session.
    if (Date.now() - row.session_last_seen.getTime() > 5 * 60_000) {
      void this.db
        .exec('UPDATE user_sessions SET last_seen_at = now(), ip = COALESCE($2, ip) WHERE id = $1', [payload.sid, req.ip ?? null])
        .catch(() => undefined);
    }

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets);
    if (roles?.length && !roles.includes(user.role)) throw forbidden();

    const adminOnly = this.reflector.getAllAndOverride<boolean>(ADMIN_ONLY, targets);
    if (adminOnly && !isPlatform(user) && !isCenterAdmin(user)) throw forbidden();

    return true;
  }
}
