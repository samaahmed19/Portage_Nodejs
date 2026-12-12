import { Injectable } from '@nestjs/common';
import { DbService } from '../database/db.service';
import { ProfileService } from '../profile/profile.service';
import { AuthUser, canManageChild, isCenterAdmin, isPlatform } from '../common/auth/auth-user';
import { forbidden, notFound } from '../common/errors/app-error';

interface Row {
  id: string;
  created_at: Date;
  action: string;
  entity: string;
  entity_id: string | null;
  actor_id: string | null;
  actor_name: string | null;
  actor_role: string | null;
  meta: Record<string, unknown>;
  ip: string | null;
}

/** What the platform owner's activity log shows (operational oversight only). */
export const OWNER_ACTIONS = [
  'center.created', 'center.updated', 'center.backup_admin_reset',
  'staff.created', 'staff.deleted', 'staff.password_reset', 'staff.sessions_revoked',
  'account.password_reset', 'account.active', 'account.disabled', 'child.created', 'child.password_reset', 'child.reassigned',
  'catalog.imported', 'catalog.restored', 'catalog.domain_updated', 'activity_guides.generation_started',
  'auth.login_failed', 'auth.password_changed', 'auth.sessions_revoked',
  'dev_team.updated', 'dev_team.photo_set', 'dev_team.photo_removed',
];

const SELECT = `
  SELECT a.id, a.created_at, a.action, a.entity, a.entity_id, a.actor_id, u.display_name AS actor_name, u.role AS actor_role, a.meta, a.ip
    FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id`;

/**
 * Phase 6 (from the ERP's audit panel and CS Gawda's logs): reading the append-only audit log.
 * Center admins read their center, the platform owner every center; staff read the history of one child.
 */
@Injectable()
export class ActivityLogService {
  constructor(
    private readonly db: DbService,
    private readonly profile: ProfileService,
  ) {}

  private view(r: Row, withIp: boolean) {
    return {
      id: r.id,
      at: r.created_at,
      action: r.action,
      entity: r.entity,
      entityId: r.entity_id,
      actorId: r.actor_id,
      actorName: r.actor_name,
      actorRole: r.actor_role,
      meta: r.meta,
      ...(withIp ? { ip: r.ip } : {}),
    };
  }

  /** Newest first, 50 per page; `before` = the `at` of the last row of the previous page. */
  async list(actor: AuthUser, q: { centerId?: string; actorId?: string; action?: string; from?: string; to?: string; before?: string }) {
    if (!isPlatform(actor) && !isCenterAdmin(actor)) throw forbidden();
    const where: string[] = [];
    const params: unknown[] = [];
    const p = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };
    if (isPlatform(actor)) {
      if (q.centerId) where.push(`a.center_id = ${p(q.centerId)}`);
      // Phase 8: the owner's log is for oversight: centers, accounts, the book, security events. Clinical work
      // (assessments, plans, sessions, profiles) and routine sign-ins stay in the centers' own logs.
      where.push(`a.action = ANY(${p(OWNER_ACTIONS)}::text[])`);
    } else {
      where.push(`a.center_id = ${p(actor.centerId)}`);
      // The platform owner's own sign-ins and the hidden backup admin's actions stay out of a center's view.
      where.push(`(u.id IS NULL OR (u.role <> 'platform_owner' AND NOT u.is_hidden))`);
    }
    if (q.actorId) where.push(`a.actor_id = ${p(q.actorId)}`);
    if (q.action) where.push(`a.action LIKE ${p(`${q.action.replace(/[\\%_]/g, (m) => '\\' + m)}%`)}`);
    if (q.from) where.push(`a.created_at >= ${p(new Date(`${q.from}T00:00:00Z`))}`);
    if (q.to) where.push(`a.created_at <= ${p(new Date(`${q.to}T23:59:59Z`))}`);
    if (q.before) where.push(`a.created_at < ${p(new Date(q.before))}`);
    const rows = await this.db.many<Row>(
      `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY a.created_at DESC LIMIT 50`,
      params,
    );
    return { items: rows.map((r) => this.view(r, true)), next: rows.length === 50 ? rows[rows.length - 1].created_at : null };
  }

  /** Everything recorded about one child: the account, its assessments, plans and sessions. */
  async childHistory(actor: AuthUser, childId: string, before?: string) {
    const ref = await this.profile.childRef(childId).catch(() => null);
    if (!ref || !canManageChild(actor, ref)) throw notFound('Child');
    const params: unknown[] = [childId, ref.centerId];
    let cursor = '';
    if (before) {
      params.push(new Date(before));
      cursor = `AND a.created_at < $3`;
    }
    const rows = await this.db.many<Row>(
      `${SELECT}
        WHERE a.center_id = $2 ${cursor}
          AND (a.entity_id = $1
               OR a.entity_id IN (SELECT id FROM assessments WHERE child_id = $1)
               OR a.entity_id IN (SELECT id FROM weekly_plans WHERE child_id = $1)
               OR a.entity_id IN (SELECT id FROM therapy_sessions WHERE child_id = $1))
          AND a.action NOT IN ('auth.login', 'auth.logout', 'auth.login_failed')
        ORDER BY a.created_at DESC LIMIT 50`,
      params,
    );
    return { items: rows.map((r) => this.view(r, false)), next: rows.length === 50 ? rows[rows.length - 1].created_at : null };
  }
}
