import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { notFound } from '../common/errors/app-error';

export interface SessionView {
  id: string;
  deviceId: string;
  deviceName: string | null;
  platform: string | null;
  ip: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  current: boolean;
}

/** Connected devices: one session row per sign-in on a device. */
@Injectable()
export class SessionsService {
  constructor(private readonly db: DbService) {}

  async listActive(userId: string, currentSessionId?: string): Promise<SessionView[]> {
    const rows = await this.db.many<{
      id: string; device_id: string; device_name: string | null; platform: string | null;
      ip: string | null; created_at: Date; last_seen_at: Date;
    }>(
      `SELECT id, device_id, device_name, platform, ip, created_at, last_seen_at
         FROM user_sessions
        WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
        ORDER BY last_seen_at DESC`,
      [userId],
    );
    return rows.map((r) => ({
      id: r.id,
      deviceId: r.device_id,
      deviceName: r.device_name,
      platform: r.platform,
      ip: r.ip,
      createdAt: r.created_at,
      lastSeenAt: r.last_seen_at,
      current: r.id === currentSessionId,
    }));
  }

  async revoke(userId: string, sessionId: string, reason: string, db: Queryable = this.db.pool): Promise<void> {
    const n = await this.db.exec(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = $3
        WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
      [sessionId, userId, reason],
      db,
    );
    if (!n) throw notFound('Session');
  }

  /** Signs out every device of a user except `keepSessionId` (if given). Returns how many. */
  revokeAll(userId: string, reason: string, keepSessionId?: string, db: Queryable = this.db.pool): Promise<number> {
    return this.db.exec(
      `UPDATE user_sessions SET revoked_at = now(), revoked_reason = $2
        WHERE user_id = $1 AND revoked_at IS NULL AND ($3::uuid IS NULL OR id <> $3)`,
      [userId, reason, keepSessionId ?? null],
      db,
    );
  }
}
