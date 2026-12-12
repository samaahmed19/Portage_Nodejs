import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AuthUser } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';

export type NotificationKind = 'plan_created' | 'home_marked' | 'item_mastered' | 'session_moved' | 'session_cancelled' | 'game_ready';

export interface NotifyInput {
  centerId: string;
  userId: string;
  kind: NotificationKind;
  entity: string;
  entityId: string;
  childId?: string | null;
  /** Words are made by the app in the reader's language; keep only ids, names, numbers and dates here. */
  data?: Record<string, unknown>;
}

/**
 * Phase 6 (from CS Gawda's alerts bell): in-app notifications. Written inside the event's transaction; an unread
 * notification of the same kind on the same thing is merged (count + 1, newest data) instead of piling up.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly db: DbService) {}

  async notify(n: NotifyInput, tx: Queryable): Promise<void> {
    await this.db.exec(
      `INSERT INTO notifications (id, center_id, user_id, kind, entity, entity_id, child_id, data)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
       ON CONFLICT (user_id, kind, entity_id) WHERE read_at IS NULL
       DO UPDATE SET count = notifications.count + 1, data = EXCLUDED.data, updated_at = now()`,
      [uuidv7(), n.centerId, n.userId, n.kind, n.entity, n.entityId, n.childId ?? null, JSON.stringify(n.data ?? {})],
      tx,
    );
  }

  /** The account's latest notifications (newest first) and how many are unread. */
  async mine(actor: AuthUser, onlyUnread = false) {
    const rows = await this.db.many<{
      id: string; kind: string; entity: string; entity_id: string; child_id: string | null; data: Record<string, unknown>;
      count: number; created_at: Date; updated_at: Date; read_at: Date | null;
    }>(
      `SELECT id, kind, entity, entity_id, child_id, data, count, created_at, updated_at, read_at
         FROM notifications
        WHERE user_id = $1 ${onlyUnread ? 'AND read_at IS NULL' : ''}
        ORDER BY updated_at DESC
        LIMIT 60`,
      [actor.id],
    );
    const unread = await this.db.one<{ c: number }>('SELECT count(*)::int AS c FROM notifications WHERE user_id = $1 AND read_at IS NULL', [actor.id]);
    return {
      unread: unread?.c ?? 0,
      items: rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        entity: r.entity,
        entityId: r.entity_id,
        childId: r.child_id,
        data: r.data,
        count: r.count,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
        read: r.read_at !== null,
      })),
    };
  }

  /** Marks the given notifications (or all of them) as read. Only the account's own rows are touched. */
  async markRead(actor: AuthUser, ids?: string[]) {
    const changed = ids?.length
      ? await this.db.exec('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND id = ANY($2::uuid[])', [actor.id, ids])
      : await this.db.exec('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [actor.id]);
    return { marked: changed };
  }
}
