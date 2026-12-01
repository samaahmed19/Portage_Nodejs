import { Inject, Injectable } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService } from '../profile/profile.service';
import { AssessmentsService } from '../assessments/assessments.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, ChildRef, canManageChild, canSeeChild, isCenterAdmin, isPlatform } from '../common/auth/auth-user';
import { CYCLE_WEEKS, attendanceRate, cleanLayout, cycleState, parseSessionStatus } from '../common/portage/cycle-rules';
import { generateCycleSessions } from './session-schedule';
import { NotificationsService } from '../notifications/notifications.service';

const DAY_MS = 24 * 60 * 60 * 1000;

interface SessionRow {
  id: string;
  child_id: string;
  child_name: string;
  assessment_id: string;
  specialist_id: string;
  specialist_name: string | null;
  session_no: number;
  scheduled_at: Date;
  duration_min: number;
  status: 'scheduled' | 'done' | 'missed' | 'cancelled';
  notes: string | null;
  marked_at: Date | null;
}

const SESSION_SELECT = `
  SELECT s.id, s.child_id, ch.full_name AS child_name, s.assessment_id, ch.specialist_id, sp.display_name AS specialist_name,
         s.session_no, s.scheduled_at, s.duration_min, s.status, s.notes, s.marked_at
    FROM therapy_sessions s
    JOIN children ch ON ch.user_id = s.child_id
    JOIN users cu ON cu.id = s.child_id AND cu.deleted_at IS NULL
    LEFT JOIN users sp ON sp.id = ch.specialist_id`;

/**
 * Feature 5: the two-month cycle (assessment, 8 weekly sessions, next assessment), the sessions calendar,
 * and the dashboard of a specialist, a center or the platform.
 */
@Injectable()
export class CyclesService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly profile: ProfileService,
    private readonly assessments: AssessmentsService,
    @Inject(APP_ENV) private readonly env: AppEnv,
    private readonly notifications: NotificationsService,
  ) {}

  // ------------------------------------------------------------ helpers

  private async child(actor: AuthUser, childId: string, mode: 'see' | 'manage', db?: Queryable): Promise<ChildRef> {
    const ref = await this.profile.childRef(childId, db).catch(() => null);
    if (!ref || !(mode === 'manage' ? canManageChild(actor, ref) : canSeeChild(actor, ref))) throw notFound('Child');
    return ref;
  }

  /**
   * Which children a staff list covers: a specialist sees their own children (all of the center when they are a
   * center admin), a center admin the center, the platform owner every center (or one with `centerId`).
   * `specialistId` narrows an admin's view to one specialist. Returns SQL on `ch` (children) and its params.
   */
  private scope(actor: AuthUser, q: { specialistId?: string; centerId?: string }, first = 1, own = false): { sql: string; params: unknown[] } {
    const parts: string[] = [];
    const params: unknown[] = [];
    const p = (v: unknown) => {
      params.push(v);
      return `$${first + params.length - 1}`;
    };
    if (isPlatform(actor)) {
      if (q.centerId) parts.push(`ch.center_id = ${p(q.centerId)}`);
    } else {
      parts.push(`ch.center_id = ${p(actor.centerId)}`);
      // `own`: only the children assigned to this account (a center admin also works as a specialist).
      if (own || !isCenterAdmin(actor)) parts.push(`ch.specialist_id = ${p(actor.id)}`);
    }
    if (q.specialistId && (isPlatform(actor) || isCenterAdmin(actor))) parts.push(`ch.specialist_id = ${p(q.specialistId)}`);
    return { sql: parts.length ? parts.join(' AND ') : 'TRUE', params };
  }

  private sessionView(r: SessionRow, forChild = false) {
    return {
      id: r.id,
      childId: r.child_id,
      childName: r.child_name,
      assessmentId: r.assessment_id,
      specialistId: r.specialist_id,
      specialistName: r.specialist_name,
      sessionNo: r.session_no,
      // The last session of the cycle is the day the next assessment is due.
      isAssessmentDay: r.session_no === CYCLE_WEEKS,
      scheduledAt: r.scheduled_at,
      durationMin: r.duration_min,
      status: r.status,
      // The specialist's session notes stay with the staff.
      notes: forChild ? null : r.notes,
      markedAt: r.marked_at,
    };
  }

  // ------------------------------------------------------------ the child's cycle

  /** The child's current cycle, the start lock, the sessions of the cycle and the progress across assessments. */
  async childCycle(actor: AuthUser, childId: string) {
    const ref = await this.child(actor, childId, 'see');
    const forChild = actor.role === 'child';
    const ageMonths = await this.assessments.childAgeMonths(childId);
    const lock = await this.assessments.startLock(actor, childId);
    const open = await this.db.one<{ id: string }>("SELECT id FROM assessments WHERE child_id = $1 AND status = 'in_progress'", [childId]);
    const done = await this.db.many<{ id: string; started_at: Date; completed_at: Date; early_reason: string | null }>(
      "SELECT id, started_at, completed_at, early_reason FROM assessments WHERE child_id = $1 AND status = 'completed' ORDER BY completed_at",
      [childId],
    );
    const last = done[done.length - 1];
    let current: unknown = null;
    if (last) {
      const rows = await this.db.many<SessionRow>(`${SESSION_SELECT} WHERE s.assessment_id = $1 ORDER BY s.session_no`, [last.id]);
      const count = (st: string) => rows.filter((r) => r.status === st).length;
      current = {
        assessmentId: last.id,
        cycleNo: done.length,
        ...cycleState(last.completed_at, new Date()),
        sessions: rows.map((r) => this.sessionView(r, forChild)),
        done: count('done'),
        missed: count('missed'),
        cancelled: count('cancelled'),
        attendance: attendanceRate(count('done'), count('missed')),
        next: (() => {
          const n = rows.find((r) => r.status === 'scheduled' && r.scheduled_at.getTime() >= Date.now() - 2 * 60 * 60 * 1000);
          return n ? this.sessionView(n, forChild) : null;
        })(),
      };
    }
    // Progress across the finished assessments: passed activities per domain, and those mastered since.
    const domains = done.length
      ? await this.db.many<{ assessment_id: string; domain_id: string; name_ar: string; name_en: string; sort_order: number; total_items: number; passed: number; failed: number; mastered: number }>(
          `SELECT ad.assessment_id, ad.domain_id, d.name_ar, d.name_en, ad.sort_order, ad.total_items, ad.passed, ad.failed,
                  (SELECT count(*)::int FROM assessment_items i JOIN skill_acquisitions sa ON sa.assessment_item_id = i.id
                    WHERE i.assessment_id = ad.assessment_id AND i.domain_id = ad.domain_id) AS mastered
             FROM assessment_domains ad JOIN portage_domains d ON d.id = ad.domain_id
            WHERE ad.assessment_id = ANY($1::uuid[]) AND ad.total_items > 0
            ORDER BY ad.sort_order`,
          [done.map((a) => a.id)],
        )
      : [];
    const history = done.map((a, i) => {
      const ds = domains.filter((d) => d.assessment_id === a.id);
      return {
        assessmentId: a.id,
        cycleNo: i + 1,
        startedAt: a.started_at,
        completedAt: a.completed_at,
        early: a.early_reason !== null,
        passed: ds.reduce((n, d) => n + d.passed, 0),
        failed: ds.reduce((n, d) => n + d.failed, 0),
        mastered: ds.reduce((n, d) => n + d.mastered, 0),
        domains: ds.map((d) => ({ domainId: d.domain_id, nameAr: d.name_ar, nameEn: d.name_en, totalItems: d.total_items, passed: d.passed, failed: d.failed, mastered: d.mastered })),
      };
    });
    return {
      childId: ref.userId,
      ageMonths,
      minMonths: 2,
      maxMonths: this.env.portageMaxMonths,
      cycleWeeks: CYCLE_WEEKS,
      inProgressId: open?.id ?? null,
      lock: forChild
        ? null
        : lock.ok
          ? { canStart: true, early: false, canOverride: lock.canOverride }
          : { canStart: false, code: lock.code, canOverride: lock.code === 'ASSESSMENT_NOT_DUE' && lock.canOverride, ...('dueOn' in lock ? { dueOn: lock.dueOn, daysLeft: lock.daysLeft } : {}) },
      current,
      history,
    };
  }

  // ------------------------------------------------------------ sessions

  /** Staff calendar: sessions between two days (at most 62 days), in the actor's scope. */
  async listSessions(actor: AuthUser, q: { from?: string; to?: string; specialistId?: string; centerId?: string }) {
    const from = q.from ? new Date(`${q.from}T00:00:00Z`) : new Date(Date.now() - 1 * DAY_MS);
    const to = q.to ? new Date(`${q.to}T23:59:59Z`) : new Date(from.getTime() + 14 * DAY_MS);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from || to.getTime() - from.getTime() > 62 * DAY_MS) {
      throw badRequest('VALIDATION_FAILED', 'from/to must be dates (YYYY-MM-DD), at most 62 days apart', { from: 'invalid' });
    }
    const sc = this.scope(actor, q, 3);
    const rows = await this.db.many<SessionRow>(
      `${SESSION_SELECT} WHERE s.scheduled_at BETWEEN $1 AND $2 AND ${sc.sql} ORDER BY s.scheduled_at, ch.full_name`,
      [from, to, ...sc.params],
    );
    return rows.map((r) => this.sessionView(r));
  }

  /**
   * Marks a session (done / missed / cancelled / back to scheduled), moves it, or edits its notes.
   * `shiftFollowing` moves the later sessions of the cycle that are still scheduled by the same amount.
   */
  async updateSession(
    actor: AuthUser,
    id: string,
    dto: { status?: string; scheduledAt?: string; notes?: string | null; durationMin?: number; shiftFollowing?: boolean },
    ip?: string,
  ) {
    await this.db.tx(async (tx) => {
      const s = await this.db.one<{ id: string; child_id: string; assessment_id: string; session_no: number; scheduled_at: Date; status: string }>(
        'SELECT id, child_id, assessment_id, session_no, scheduled_at, status FROM therapy_sessions WHERE id = $1 FOR UPDATE',
        [id],
        tx,
      );
      if (!s) throw notFound('Session');
      const ref = await this.child(actor, s.child_id, 'manage', tx).catch(() => {
        throw notFound('Session');
      });
      const status = dto.status === undefined ? undefined : parseSessionStatus(dto.status);
      if (dto.status !== undefined && status === undefined) {
        throw badRequest('VALIDATION_FAILED', 'status must be scheduled, done, missed or cancelled', { status: 'invalid' });
      }
      if (status && status !== 'scheduled' && status !== 'cancelled' && s.scheduled_at.getTime() > Date.now() + 12 * 60 * 60 * 1000) {
        throw new AppError(409, 'SESSION_IN_FUTURE', 'A session can be marked done or missed on its day or after');
      }
      const at = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
      if (dto.scheduledAt && (!at || Number.isNaN(at.getTime()))) throw badRequest('VALIDATION_FAILED', 'scheduledAt must be a date-time', { scheduledAt: 'invalid' });
      await this.db.exec(
        `UPDATE therapy_sessions
            SET status = coalesce($2, status),
                marked_at = CASE WHEN $2::text IS NULL THEN marked_at WHEN $2 = 'scheduled' THEN NULL ELSE now() END,
                marked_by = CASE WHEN $2::text IS NULL THEN marked_by WHEN $2 = 'scheduled' THEN NULL ELSE $3::uuid END,
                scheduled_at = coalesce($4, scheduled_at),
                notes = CASE WHEN $5 THEN $6 ELSE notes END,
                duration_min = coalesce($7, duration_min),
                updated_at = now()
          WHERE id = $1`,
        [id, status ?? null, actor.id, at, dto.notes !== undefined, dto.notes?.trim() || null, dto.durationMin ?? null],
        tx,
      );
      let shifted = 0;
      if (at && dto.shiftFollowing) {
        shifted = await this.db.exec(
          `UPDATE therapy_sessions SET scheduled_at = scheduled_at + ($3::timestamptz - $4::timestamptz), updated_at = now()
            WHERE assessment_id = $1 AND session_no > $2 AND status = 'scheduled'`,
          [s.assessment_id, s.session_no, at, s.scheduled_at],
          tx,
        );
      }
      await this.audit.log(
        { centerId: ref.centerId, actorId: actor.id, action: 'session.updated', entity: 'therapy_session', entityId: id, ip,
          meta: { status: status ?? null, moved: at !== null, shifted } },
        tx,
      );
      // The guardian is told when a session is moved or cancelled.
      if (status === 'cancelled' || (at && at.getTime() !== s.scheduled_at.getTime())) {
        await this.notifications.notify(
          {
            centerId: ref.centerId,
            userId: s.child_id,
            kind: status === 'cancelled' ? 'session_cancelled' : 'session_moved',
            entity: 'therapy_session',
            entityId: s.id,
            childId: s.child_id,
            data: { sessionNo: s.session_no, at: (at ?? s.scheduled_at).toISOString(), shifted },
          },
          tx,
        );
      }
    });
    const r = await this.db.one<SessionRow>(`${SESSION_SELECT} WHERE s.id = $1`, [id]);
    return this.sessionView(r!);
  }

  /** For an assessment finished before sessions existed (or to choose another first day): creates its cycle's sessions. */
  async generate(actor: AuthUser, assessmentId: string, firstAt: string | undefined, ip?: string) {
    let created = 0;
    await this.db.tx(async (tx) => {
      const a = await this.db.one<{ child_id: string; status: string }>('SELECT child_id, status FROM assessments WHERE id = $1 FOR UPDATE', [assessmentId], tx);
      if (!a) throw notFound('Assessment');
      const ref = await this.child(actor, a.child_id, 'manage', tx).catch(() => {
        throw notFound('Assessment');
      });
      if (a.status !== 'completed') throw new AppError(409, 'ASSESSMENT_NOT_READY', 'Finish the assessment first');
      const first = firstAt ? new Date(firstAt) : undefined;
      if (first && Number.isNaN(first.getTime())) throw badRequest('VALIDATION_FAILED', 'firstAt must be a date-time', { firstAt: 'invalid' });
      created = await generateCycleSessions(this.db, assessmentId, tx, { firstAt: first });
      if (created === 0) throw new AppError(409, 'SESSIONS_EXIST', 'This cycle already has its sessions');
      await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'sessions.generated', entity: 'assessment', entityId: assessmentId, ip, meta: { created } }, tx);
    });
    const rows = await this.db.many<SessionRow>(`${SESSION_SELECT} WHERE s.assessment_id = $1 ORDER BY s.session_no`, [assessmentId]);
    return rows.map((r) => this.sessionView(r));
  }

  // ------------------------------------------------------------ dashboard

  async dashboard(actor: AuthUser, _q: { specialistId?: string; centerId?: string }) {
    // Phase 8: the dashboard is "my work": the children assigned to this account, admins included.
    const q: { specialistId?: string; centerId?: string } = {};
    const sc = this.scope(actor, q, 1, true);
    const w = sc.sql;
    const P = sc.params;
    const n = P.length;
    const now = new Date();
    const startToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const endToday = new Date(startToday.getTime() + DAY_MS - 1);
    const in7 = new Date(startToday.getTime() + 8 * DAY_MS - 1);
    const weeksAgo8 = new Date(startToday.getTime() - 56 * DAY_MS);

    const kids = await this.db.many<{
      user_id: string; full_name: string; specialist_name: string | null; last_completed: Date | null; open_id: string | null; any_assessment: boolean;
      age_months: number; photo_version: number; has_photo: boolean; plan_total: number; plan_home_done: number; plan_to_check: number; plan_id: string | null;
    }>(
      `SELECT ch.user_id, ch.full_name, sp.display_name AS specialist_name, cu.photo_version, (cu.photo_path IS NOT NULL) AS has_photo,
              (CASE WHEN ch.birth_date IS NOT NULL
                    THEN (extract(year FROM age(now(), ch.birth_date)) * 12 + extract(month FROM age(now(), ch.birth_date)))::int
                    ELSE ch.age_months_at_entry + (extract(year FROM age(now(), ch.created_at)) * 12 + extract(month FROM age(now(), ch.created_at)))::int
               END) AS age_months,
              (SELECT p.id FROM weekly_plans p WHERE p.child_id = ch.user_id AND p.status = 'active' ORDER BY p.created_at DESC LIMIT 1) AS plan_id,
              (SELECT count(*)::int FROM weekly_plans p JOIN weekly_plan_items i ON i.plan_id = p.id WHERE p.child_id = ch.user_id AND p.status = 'active') AS plan_total,
              (SELECT count(*)::int FROM weekly_plans p JOIN weekly_plan_items i ON i.plan_id = p.id WHERE p.child_id = ch.user_id AND p.status = 'active' AND i.home_status = 'done') AS plan_home_done,
              (SELECT count(*)::int FROM weekly_plans p JOIN weekly_plan_items i ON i.plan_id = p.id WHERE p.child_id = ch.user_id AND p.status = 'active' AND i.home_status = 'done' AND i.check_result IS NULL) AS plan_to_check,
              (SELECT max(a.completed_at) FROM assessments a WHERE a.child_id = ch.user_id AND a.status = 'completed') AS last_completed,
              (SELECT a.id FROM assessments a WHERE a.child_id = ch.user_id AND a.status = 'in_progress' LIMIT 1) AS open_id,
              EXISTS (SELECT 1 FROM assessments a WHERE a.child_id = ch.user_id AND a.status <> 'cancelled') AS any_assessment
         FROM children ch
         JOIN users cu ON cu.id = ch.user_id AND cu.deleted_at IS NULL
         LEFT JOIN users sp ON sp.id = ch.specialist_id
        WHERE ${w}
        ORDER BY ch.full_name`,
      P,
    );
    const due: { childId: string; childName: string; specialistName: string | null; dueOn: string; daysLeft: number; status: string; inProgressId: string | null }[] = [];
    for (const k of kids) {
      if (!k.last_completed) continue;
      const c = cycleState(k.last_completed, now);
      if (c.status !== 'running') {
        due.push({ childId: k.user_id, childName: k.full_name, specialistName: k.specialist_name, dueOn: c.dueOn, daysLeft: c.daysLeft, status: c.status, inProgressId: k.open_id });
      }
    }
    due.sort((a, b) => a.daysLeft - b.daysLeft);
    const firstNeeded = kids.filter((k) => !k.any_assessment);

    const sessions = (from: Date, to: Date) =>
      this.db.many<SessionRow>(`${SESSION_SELECT} WHERE s.scheduled_at BETWEEN $${n + 1} AND $${n + 2} AND ${w} ORDER BY s.scheduled_at`, [...P, from, to]);
    const today = await sessions(startToday, endToday);
    const week = await sessions(startToday, in7);
    const toRecord = await this.db.one<{ c: number }>(
      `SELECT count(*)::int AS c FROM therapy_sessions s JOIN children ch ON ch.user_id = s.child_id
        WHERE s.status = 'scheduled' AND s.scheduled_at < $${n + 1} AND ${w}`,
      [...P, startToday],
    );
    const att = await this.db.one<{ done: number; missed: number }>(
      `SELECT count(*) FILTER (WHERE s.status = 'done')::int AS done, count(*) FILTER (WHERE s.status = 'missed')::int AS missed
         FROM therapy_sessions s JOIN children ch ON ch.user_id = s.child_id
        WHERE s.scheduled_at >= $${n + 1} AND ${w}`,
      [...P, weeksAgo8],
    );
    const trend = await this.db.many<{ wk: string; done: number; missed: number }>(
      `SELECT to_char(date_trunc('week', s.scheduled_at), 'YYYY-MM-DD') AS wk,
              count(*) FILTER (WHERE s.status = 'done')::int AS done, count(*) FILTER (WHERE s.status = 'missed')::int AS missed
         FROM therapy_sessions s JOIN children ch ON ch.user_id = s.child_id
        WHERE s.scheduled_at >= $${n + 1} AND s.scheduled_at <= $${n + 2} AND ${w}
        GROUP BY 1 ORDER BY 1`,
      [...P, weeksAgo8, endToday],
    );
    const masteredTrend = await this.db.many<{ wk: string; c: number }>(
      `SELECT to_char(date_trunc('week', sa.acquired_at), 'YYYY-MM-DD') AS wk, count(*)::int AS c
         FROM skill_acquisitions sa JOIN children ch ON ch.user_id = sa.child_id
        WHERE sa.acquired_at >= $${n + 1} AND ${w}
        GROUP BY 1 ORDER BY 1`,
      [...P, weeksAgo8],
    );
    const plans = await this.db.many<{ plan_id: string; child_id: string; child_name: string; total: number; home_done: number; to_check: number }>(
      `SELECT p.id AS plan_id, p.child_id, ch.full_name AS child_name, count(i.id)::int AS total,
              count(i.id) FILTER (WHERE i.home_status = 'done')::int AS home_done,
              count(i.id) FILTER (WHERE i.home_status = 'done' AND i.check_result IS NULL)::int AS to_check
         FROM weekly_plans p JOIN children ch ON ch.user_id = p.child_id JOIN weekly_plan_items i ON i.plan_id = p.id
        WHERE p.status = 'active' AND ${w}
        GROUP BY p.id, p.child_id, ch.full_name`,
      P,
    );
    const mastered30 = await this.db.one<{ c: number }>(
      `SELECT count(*)::int AS c FROM skill_acquisitions sa JOIN children ch ON ch.user_id = sa.child_id
        WHERE sa.acquired_at >= $${n + 1} AND ${w}`,
      [...P, new Date(startToday.getTime() - 30 * DAY_MS)],
    );
    // Domains: in each child's latest finished assessment, the share of activities passed.
    const domains = await this.db.many<{ domain_id: string; name_ar: string; name_en: string; passed: number; total: number; mastered: number }>(
      `WITH latest AS (
         SELECT DISTINCT ON (a.child_id) a.id FROM assessments a JOIN children ch ON ch.user_id = a.child_id
          WHERE a.status = 'completed' AND ${w} ORDER BY a.child_id, a.completed_at DESC)
       SELECT ad.domain_id, d.name_ar, d.name_en, sum(ad.passed)::int AS passed, sum(ad.total_items)::int AS total,
              (SELECT count(*)::int FROM assessment_items i JOIN skill_acquisitions sa ON sa.assessment_item_id = i.id WHERE i.assessment_id IN (SELECT id FROM latest) AND i.domain_id = ad.domain_id) AS mastered
         FROM assessment_domains ad JOIN portage_domains d ON d.id = ad.domain_id
        WHERE ad.assessment_id IN (SELECT id FROM latest) AND ad.total_items > 0
        GROUP BY ad.domain_id, d.name_ar, d.name_en, d.sort_order ORDER BY d.sort_order`,
      P,
    );
    // Children who need attention: two missed sessions in the last four weeks, or never assessed.
    const missedMany = await this.db.many<{ child_id: string; child_name: string; missed: number }>(
      `SELECT s.child_id, ch.full_name AS child_name, count(*)::int AS missed
         FROM therapy_sessions s JOIN children ch ON ch.user_id = s.child_id JOIN users cu ON cu.id = s.child_id AND cu.deleted_at IS NULL
        WHERE s.status = 'missed' AND s.scheduled_at >= $${n + 1} AND ${w}
        GROUP BY s.child_id, ch.full_name HAVING count(*) >= 2 ORDER BY 3 DESC`,
      [...P, new Date(startToday.getTime() - 28 * DAY_MS)],
    );
    const homeTotal = plans.reduce((x, p) => x + p.total, 0);
    const homeDone = plans.reduce((x, p) => x + p.home_done, 0);
    const layoutRow = await this.db.one<{ dashboard_layout: { order?: unknown; hidden?: unknown } }>('SELECT dashboard_layout FROM users WHERE id = $1', [actor.id]);

    // Weeks of the trend, oldest first, with zeros for weeks without sessions.
    const monday = (d: Date) => {
      const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
      x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
      return x.toISOString().slice(0, 10);
    };
    const weeks = Array.from({ length: 8 }, (_, i) => monday(new Date(startToday.getTime() - (7 - i) * 7 * DAY_MS)));

    // Phase 8: one card per assigned child with what the specialist needs at a glance.
    const children = kids.map((k) => {
      const c = k.last_completed ? cycleState(k.last_completed, now) : null;
      return {
        id: k.user_id,
        fullName: k.full_name,
        ageMonths: k.age_months,
        hasPhoto: k.has_photo,
        photoVersion: k.photo_version,
        // none | in_progress | running | due | overdue
        assessmentStatus: k.open_id ? 'in_progress' : c ? c.status : 'none',
        openAssessmentId: k.open_id,
        lastAssessmentAt: k.last_completed,
        nextAssessmentOn: c?.dueOn ?? null,
        training: k.plan_id ? { planId: k.plan_id, total: k.plan_total, homeDone: k.plan_home_done, toCheck: k.plan_to_check } : null,
      };
    });

    return {
      generatedAt: now,
      children,
      scope: { specialistId: q.specialistId ?? null, centerId: q.centerId ?? null, mine: !isPlatform(actor) && !isCenterAdmin(actor) },
      layout: cleanLayout(layoutRow?.dashboard_layout ?? {}),
      kpis: {
        children: kids.length,
        inCycle: kids.filter((k) => k.last_completed !== null).length,
        firstAssessmentNeeded: firstNeeded.length,
        inProgress: kids.filter((k) => k.open_id !== null).length,
        due: due.filter((d) => d.status === 'due').length,
        overdue: due.filter((d) => d.status === 'overdue').length,
        sessionsToday: today.filter((s) => s.status !== 'cancelled').length,
        sessionsWeek: week.filter((s) => s.status !== 'cancelled').length,
        toRecord: toRecord?.c ?? 0,
        attendance: attendanceRate(att?.done ?? 0, att?.missed ?? 0),
        homeRate: homeTotal === 0 ? null : Math.round((homeDone * 100) / homeTotal),
        toRetest: plans.reduce((x, p) => x + p.to_check, 0),
        mastered30: mastered30?.c ?? 0,
      },
      today: today.map((s) => this.sessionView(s)),
      week: week.map((s) => this.sessionView(s)),
      due,
      retest: plans.filter((p) => p.to_check > 0).map((p) => ({ planId: p.plan_id, childId: p.child_id, childName: p.child_name, toCheck: p.to_check })),
      attention: [
        ...missedMany.map((m) => ({ childId: m.child_id, childName: m.child_name, reason: 'missed' as const, count: m.missed })),
        ...firstNeeded.map((k) => ({ childId: k.user_id, childName: k.full_name, reason: 'no_assessment' as const, count: 0 })),
      ],
      sessionsTrend: weeks.map((wk) => {
        const t = trend.find((x) => x.wk === wk);
        return { week: wk, done: t?.done ?? 0, missed: t?.missed ?? 0 };
      }),
      masteredTrend: weeks.map((wk) => ({ week: wk, mastered: masteredTrend.find((x) => x.wk === wk)?.c ?? 0 })),
      domains: domains.map((d) => ({ domainId: d.domain_id, nameAr: d.name_ar, nameEn: d.name_en, passed: d.passed, total: d.total, mastered: d.mastered })),
    };
  }

  /** Each account arranges its own dashboard: card order and hidden cards. */
  async saveLayout(actor: AuthUser, body: { order?: unknown; hidden?: unknown }) {
    const layout = cleanLayout(body);
    await this.db.exec('UPDATE users SET dashboard_layout = $2::jsonb WHERE id = $1', [actor.id, JSON.stringify(layout)]);
    return layout;
  }
}
