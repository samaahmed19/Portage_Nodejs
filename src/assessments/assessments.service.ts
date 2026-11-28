import { Inject, Injectable } from '@nestjs/common';
import { APP_ENV, AppEnv } from '../config/env';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService, monthsBetween } from '../profile/profile.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, ChildRef, canManageChild, canSeeChild, isCenterAdmin, isPlatform } from '../common/auth/auth-user';
import { StartCheck, checkStart } from '../common/portage/cycle-rules';
import { generateCycleSessions } from '../cycles/session-schedule';
import { uuidv7 } from '../common/text/ids';
import { Result, checkAnswer, evaluateDomain, includedByAge } from '../common/portage/assessment-rules';

interface AssessmentRow {
  id: string;
  center_id: string;
  child_id: string;
  started_by: string;
  started_by_name: string | null;
  status: 'in_progress' | 'completed' | 'cancelled';
  child_age_months: number;
  max_age_months: number;
  stop_after_fails: number;
  started_at: Date;
  completed_at: Date | null;
}

interface DomainRow {
  domain_id: string;
  name_ar: string;
  name_en: string;
  sort_order: number;
  status: 'pending' | 'in_progress' | 'stopped' | 'completed';
  total_items: number;
  passed: number;
  failed: number;
  consecutive_fails: number;
  stopped_at_position: number | null;
  finished_at: Date | null;
  mastered: number;
}

interface ItemRow {
  id: string;
  domain_id: string;
  position: number;
  item_no: number;
  age_label: string | null;
  age_from_months: number;
  age_to_months: number;
  text_ar: string;
  text_en: string | null;
  result: Result;
  answered_at: Date | null;
  mastered_at: Date | null;
}

/**
 * Portage assessment: a frozen list of activities per domain (from the catalog, by the child's age),
 * tested in order; a domain stops after N failures in a row (10). Every domain is independent.
 */
@Injectable()
export class AssessmentsService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly profile: ProfileService,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  // ------------------------------------------------------------ access

  private async loadAssessment(id: string, db: Queryable = this.db.pool, forUpdate = false): Promise<AssessmentRow> {
    const r = await this.db.one<AssessmentRow>(
      `SELECT a.id, a.center_id, a.child_id, a.started_by, u.display_name AS started_by_name, a.status, a.child_age_months,
              a.max_age_months, a.stop_after_fails, a.started_at, a.completed_at
         FROM assessments a LEFT JOIN users u ON u.id = a.started_by
        WHERE a.id = $1 ${forUpdate ? 'FOR UPDATE OF a' : ''}`,
      [id],
      db,
    );
    if (!r) throw notFound('Assessment');
    return r;
  }

  private async access(actor: AuthUser, a: { child_id: string }, mode: 'see' | 'manage'): Promise<ChildRef> {
    const ref = await this.profile.childRef(a.child_id).catch(() => null);
    if (!ref) throw notFound('Assessment');
    const ok = mode === 'manage' ? canManageChild(actor, ref) : canSeeChild(actor, ref);
    if (!ok) throw notFound('Assessment');
    return ref;
  }

  // ------------------------------------------------------------ views

  private async domainRows(assessmentId: string, db: Queryable = this.db.pool): Promise<DomainRow[]> {
    return this.db.many<DomainRow>(
      `SELECT ad.domain_id, d.name_ar, d.name_en, ad.sort_order, ad.status, ad.total_items, ad.passed, ad.failed,
              ad.consecutive_fails, ad.stopped_at_position, ad.finished_at,
              (SELECT count(*)::int FROM assessment_items i
                WHERE i.assessment_id = ad.assessment_id AND i.domain_id = ad.domain_id AND i.mastered_at IS NOT NULL) AS mastered
         FROM assessment_domains ad JOIN portage_domains d ON d.id = ad.domain_id
        WHERE ad.assessment_id = $1 ORDER BY ad.sort_order, ad.domain_id`,
      [assessmentId],
      db,
    );
  }

  private domainView(d: DomainRow, stopAfter: number) {
    const answered = d.passed + d.failed;
    return {
      domainId: d.domain_id,
      nameAr: d.name_ar,
      nameEn: d.name_en,
      status: d.status,
      totalItems: d.total_items,
      answered,
      passed: d.passed,
      failed: d.failed,
      // Feature 4: failed items later confirmed as mastered after a weekly plan.
      mastered: d.mastered,
      consecutiveFails: d.consecutive_fails,
      stopAfter,
      stoppedAtPosition: d.stopped_at_position,
      nextPosition: d.status === 'stopped' || d.status === 'completed' ? null : answered + 1,
      finishedAt: d.finished_at,
    };
  }

  private async view(a: AssessmentRow, db: Queryable = this.db.pool) {
    const domains = (await this.domainRows(a.id, db)).map((d) => this.domainView(d, a.stop_after_fails));
    const child = await this.db.one<{ full_name: string; username: string }>(
      'SELECT ch.full_name, u.username FROM children ch JOIN users u ON u.id = ch.user_id WHERE ch.user_id = $1',
      [a.child_id],
      db,
    );
    return {
      id: a.id,
      childId: a.child_id,
      childName: child?.full_name ?? '',
      childUsername: child?.username ?? '',
      status: a.status,
      childAgeMonths: a.child_age_months,
      maxAgeMonths: a.max_age_months,
      stopAfter: a.stop_after_fails,
      startedAt: a.started_at,
      startedBy: { id: a.started_by, name: a.started_by_name },
      completedAt: a.completed_at,
      readyToFinish: a.status === 'in_progress' && domains.every((d) => d.status === 'stopped' || d.status === 'completed'),
      totals: {
        items: domains.reduce((n, d) => n + d.totalItems, 0),
        answered: domains.reduce((n, d) => n + d.answered, 0),
        passed: domains.reduce((n, d) => n + d.passed, 0),
        failed: domains.reduce((n, d) => n + d.failed, 0),
        mastered: domains.reduce((n, d) => n + d.mastered, 0),
      },
      domains,
    };
  }

  async listForChild(actor: AuthUser, childId: string) {
    const ref = await this.profile.childRef(childId);
    if (!canSeeChild(actor, ref)) throw notFound('Child');
    const rows = await this.db.many<AssessmentRow>(
      `SELECT a.id, a.center_id, a.child_id, a.started_by, u.display_name AS started_by_name, a.status, a.child_age_months,
              a.max_age_months, a.stop_after_fails, a.started_at, a.completed_at
         FROM assessments a LEFT JOIN users u ON u.id = a.started_by
        WHERE a.center_id = $1 AND a.child_id = $2 AND a.status <> 'cancelled'
        ORDER BY a.started_at DESC`,
      [ref.centerId, childId],
    );
    return Promise.all(rows.map((a) => this.view(a)));
  }

  async get(actor: AuthUser, id: string) {
    const a = await this.loadAssessment(id);
    await this.access(actor, a, 'see');
    return this.view(a);
  }

  async items(actor: AuthUser, id: string, domainId: string) {
    const a = await this.loadAssessment(id);
    await this.access(actor, a, 'see');
    const rows = await this.itemRows(id, domainId);
    if (!rows.length && !(await this.db.one('SELECT 1 FROM assessment_domains WHERE assessment_id = $1 AND domain_id = $2', [id, domainId]))) {
      throw notFound('Domain');
    }
    const ev = evaluateDomain(rows.map((r) => r.result), a.stop_after_fails);
    return rows.map((r, i) => ({
      id: r.id,
      position: r.position,
      itemNo: r.item_no,
      ageLabel: r.age_label,
      ageFromMonths: r.age_from_months,
      ageToMonths: r.age_to_months,
      textAr: r.text_ar,
      textEn: r.text_en,
      result: r.result,
      answeredAt: r.answered_at,
      // Feature 4: failed here, later confirmed as mastered by the specialist after the weekly plan.
      masteredAt: r.mastered_at,
      // What the screen may do with this row.
      isNext: ev.nextIndex === i,
      locked: a.status !== 'in_progress' || (ev.stoppedAt !== null && i > ev.stoppedAt) || (ev.nextIndex !== null && i > ev.nextIndex) || (ev.nextIndex === null && r.result === null),
    }));
  }

  private itemRows(assessmentId: string, domainId: string, db: Queryable = this.db.pool): Promise<ItemRow[]> {
    return this.db.many<ItemRow>(
      `SELECT id, domain_id, position, item_no, age_label, age_from_months, age_to_months, text_ar, text_en, result, answered_at, mastered_at
         FROM assessment_items WHERE assessment_id = $1 AND domain_id = $2 ORDER BY position`,
      [assessmentId, domainId],
      db,
    );
  }

  // ------------------------------------------------------------ start

  /** The child's age today: from the birth date when known, else the age given at registration + time since. */
  async childAgeMonths(childId: string, db: Queryable = this.db.pool): Promise<number> {
    const c = await this.db.one<{ birth_date: string | null; age_months_at_entry: number; created_at: Date }>(
      'SELECT birth_date::text AS birth_date, age_months_at_entry, created_at FROM children WHERE user_id = $1',
      [childId],
      db,
    );
    if (!c) throw notFound('Child');
    const now = new Date();
    return c.birth_date ? monthsBetween(new Date(c.birth_date), now) : c.age_months_at_entry + monthsBetween(c.created_at, now);
  }

  /** When the child's last assessment was completed (the start of the current cycle), or null before the first one. */
  async lastCompletedAt(childId: string, db: Queryable = this.db.pool): Promise<Date | null> {
    const r = await this.db.one<{ completed_at: Date }>(
      "SELECT completed_at FROM assessments WHERE child_id = $1 AND status = 'completed' ORDER BY completed_at DESC LIMIT 1",
      [childId],
      db,
    );
    return r?.completed_at ?? null;
  }

  /** Feature 5: may a new assessment start today (age 2-36 months, and the two-month cycle)? */
  async startLock(actor: AuthUser, childId: string, override = false, db: Queryable = this.db.pool): Promise<StartCheck & { canOverride: boolean }> {
    const canOverride = isPlatform(actor) || isCenterAdmin(actor);
    const check = checkStart({
      ageMonths: await this.childAgeMonths(childId, db),
      maxMonths: this.env.portageMaxMonths,
      lastCompletedAt: await this.lastCompletedAt(childId, db),
      today: new Date(),
      override,
      canOverride,
    });
    return { ...check, canOverride };
  }

  async start(actor: AuthUser, childId: string, ip?: string, opts: { override?: boolean; reason?: string } = {}) {
    const ref = await this.profile.childRef(childId);
    if (!canManageChild(actor, ref)) throw notFound('Child');
    const id = uuidv7();
    await this.db.tx(async (tx) => {
      // The child's row is the lock: two starts for the same child run one after the other.
      await this.db.exec('SELECT 1 FROM children WHERE user_id = $1 FOR UPDATE', [childId], tx);
      const open = await this.db.one<{ id: string }>(
        "SELECT id FROM assessments WHERE child_id = $1 AND status = 'in_progress' FOR UPDATE",
        [childId],
        tx,
      );
      if (open) {
        throw new AppError(409, 'ASSESSMENT_IN_PROGRESS', 'This child already has an open assessment', { assessmentId: open.id });
      }
      const reason = opts.reason?.trim() ?? '';
      const lock = await this.startLock(actor, childId, opts.override === true && reason.length > 0, tx);
      if (!lock.ok) {
        if (lock.code === 'ASSESSMENT_NOT_DUE') {
          throw new AppError(409, 'ASSESSMENT_NOT_DUE', 'The next assessment is due later in the cycle', {
            dueOn: lock.dueOn,
            daysLeft: String(lock.daysLeft),
            canOverride: String(lock.canOverride),
          });
        }
        throw new AppError(409, lock.code, 'The assessment covers children from 2 months to 3 years', {
          minMonths: String(lock.minMonths),
          maxMonths: String(lock.maxMonths),
        });
      }
      await this.createSnapshot(id, ref, actor.id, tx);
      if (lock.early) await this.db.exec('UPDATE assessments SET early_reason = $2 WHERE id = $1', [id, reason.slice(0, 500)], tx);
      await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'assessment.started', entity: 'assessment', entityId: id,
        meta: { childId, ...(lock.early ? { early: true, reason: reason.slice(0, 500) } : {}) }, ip }, tx);
    });
    return this.get(actor, id);
  }

  /** Freezes the activities for this child's age (Part 1: up to PORTAGE_MAX_MONTHS) into the assessment. */
  private async createSnapshot(id: string, ref: ChildRef, startedBy: string, tx: Queryable): Promise<void> {
    const age = await this.childAgeMonths(ref.userId, tx);
    const maxAge = this.env.portageMaxMonths;
    const stopAfter = this.env.assessmentStopAfter;
    const domains = await this.db.many<{ id: string; sort_order: number }>(
      'SELECT id, sort_order FROM portage_domains WHERE in_assessment ORDER BY sort_order, id',
      [],
      tx,
    );
    const activities = await this.db.many<{
      id: string; domain_id: string; item_no: number; age_label: string | null; age_from_months: number; age_to_months: number;
      text_ar: string; text_en: string | null;
    }>(
      `SELECT id, domain_id, item_no, age_label, age_from_months, age_to_months, text_ar, text_en
         FROM portage_activities WHERE deleted_at IS NULL ORDER BY domain_id, item_no`,
      [],
      tx,
    );
    const included = activities.filter((a) => includedByAge(a.age_from_months, age, maxAge));
    if (!included.some((a) => domains.some((d) => d.id === a.domain_id))) {
      throw new AppError(400, 'CATALOG_EMPTY', 'No activities match this child yet: import the Portage activities first');
    }
    await this.db.exec(
      `INSERT INTO assessments (id, center_id, child_id, started_by, child_age_months, max_age_months, stop_after_fails)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, ref.centerId, ref.userId, startedBy, age, maxAge, stopAfter],
      tx,
    );
    for (const d of domains) {
      const list = included.filter((a) => a.domain_id === d.id);
      await this.db.exec(
        `INSERT INTO assessment_domains (assessment_id, domain_id, sort_order, total_items, status, finished_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, d.id, d.sort_order, list.length, list.length ? 'pending' : 'completed', list.length ? null : new Date()],
        tx,
      );
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        await this.db.exec(
          `INSERT INTO assessment_items (id, assessment_id, domain_id, position, activity_id, item_no, age_label,
                                         age_from_months, age_to_months, text_ar, text_en)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [uuidv7(), id, d.id, i + 1, a.id, a.item_no, a.age_label, a.age_from_months, a.age_to_months, a.text_ar, a.text_en],
          tx,
        );
      }
    }
  }

  // ------------------------------------------------------------ answer

  /**
   * Records "can do" (pass) / "cannot do" (fail) for one activity, or clears the last answer (null).
   * Re-evaluates the domain; the response says when the domain has just stopped (10 failures in a row).
   */
  async answer(actor: AuthUser, id: string, itemId: string, value: Result, ip?: string) {
    const out = await this.db.tx(async (tx) => {
      const a = await this.loadAssessment(id, tx, true);
      const ref = await this.access(actor, a, 'manage');
      if (a.status !== 'in_progress') throw new AppError(409, 'ASSESSMENT_LOCKED', 'This assessment is closed');
      const item = await this.db.one<{ domain_id: string; position: number }>(
        'SELECT domain_id, position FROM assessment_items WHERE id = $1 AND assessment_id = $2',
        [itemId, id],
        tx,
      );
      if (!item) throw notFound('Activity');
      const rows = await this.itemRows(id, item.domain_id, tx);
      const before = evaluateDomain(rows.map((r) => r.result), a.stop_after_fails);
      const index = item.position - 1;
      const check = checkAnswer(rows.map((r) => r.result), index, value, a.stop_after_fails);
      if (check === 'after_stop') throw new AppError(409, 'DOMAIN_STOPPED', 'This domain stopped after consecutive failures');
      if (check !== 'ok') throw new AppError(409, 'ANSWER_OUT_OF_ORDER', 'Answer the activities in order (or undo the last one)');

      await this.db.exec(
        'UPDATE assessment_items SET result = $2, answered_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END, answered_by = $3 WHERE id = $1',
        [itemId, value, value === null ? null : actor.id],
        tx,
      );
      const results = rows.map((r, i) => (i === index ? value : r.result));
      const ev = evaluateDomain(results, a.stop_after_fails);
      // Once the domain stops, the activities after the stop point are "not assessed".
      if (ev.stoppedAt !== null) {
        await this.db.exec(
          `UPDATE assessment_items SET result = NULL, answered_at = NULL, answered_by = NULL
            WHERE assessment_id = $1 AND domain_id = $2 AND position > $3 AND result IS NOT NULL`,
          [id, item.domain_id, ev.stoppedAt + 1],
          tx,
        );
      }
      await this.db.exec(
        `UPDATE assessment_domains SET status = $3, passed = $4, failed = $5, consecutive_fails = $6, stopped_at_position = $7,
                finished_at = CASE WHEN $3 IN ('stopped', 'completed') THEN COALESCE(finished_at, now()) ELSE NULL END
          WHERE assessment_id = $1 AND domain_id = $2`,
        [id, item.domain_id, ev.status, ev.passed, ev.failed, ev.consecutiveFails, ev.stoppedAt === null ? null : ev.stoppedAt + 1],
        tx,
      );
      await this.db.exec('UPDATE assessments SET updated_at = now() WHERE id = $1', [id], tx);
      if (ev.status === 'stopped' && before.status !== 'stopped') {
        await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'assessment.domain_stopped', entity: 'assessment', entityId: id,
          meta: { domainId: item.domain_id, position: ev.stoppedAt! + 1, failed: ev.failed }, ip }, tx);
      }
      return { domainId: item.domain_id, justStopped: ev.status === 'stopped' && before.status !== 'stopped', justCompleted: ev.status === 'completed' && before.status !== 'completed' };
    });
    const a = await this.loadAssessment(id);
    const domains = await this.domainRows(id);
    const d = domains.find((x) => x.domain_id === out.domainId)!;
    return {
      ...out,
      domain: this.domainView(d, a.stop_after_fails),
      readyToFinish: domains.every((x) => x.status === 'stopped' || x.status === 'completed'),
    };
  }

  // ------------------------------------------------------------ finish / cancel / errors

  async finish(actor: AuthUser, id: string, ip?: string) {
    await this.db.tx(async (tx) => {
      const a = await this.loadAssessment(id, tx, true);
      const ref = await this.access(actor, a, 'manage');
      if (a.status !== 'in_progress') throw new AppError(409, 'ASSESSMENT_LOCKED', 'This assessment is closed');
      const open = await this.db.one(
        "SELECT 1 FROM assessment_domains WHERE assessment_id = $1 AND status NOT IN ('stopped', 'completed')",
        [id],
        tx,
      );
      if (open) throw new AppError(409, 'ASSESSMENT_NOT_READY', 'Every domain must be finished or stopped first');
      await this.db.exec(
        "UPDATE assessments SET status = 'completed', completed_at = now(), completed_by = $2, updated_at = now() WHERE id = $1",
        [id, actor.id],
        tx,
      );
      // Feature 5: finishing opens the next two-month cycle with its 8 weekly sessions.
      const sessions = await generateCycleSessions(this.db, id, tx);
      await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'assessment.completed', entity: 'assessment', entityId: id, ip,
        meta: { sessions } }, tx);
    });
    return this.get(actor, id);
  }

  async cancel(actor: AuthUser, id: string, ip?: string) {
    await this.db.tx(async (tx) => {
      const a = await this.loadAssessment(id, tx, true);
      const ref = await this.access(actor, a, 'manage');
      if (a.status !== 'in_progress') throw new AppError(409, 'ASSESSMENT_LOCKED', 'This assessment is closed');
      await this.db.exec("UPDATE assessments SET status = 'cancelled', cancelled_at = now(), updated_at = now() WHERE id = $1", [id], tx);
      await this.audit.log({ centerId: ref.centerId, actorId: actor.id, action: 'assessment.cancelled', entity: 'assessment', entityId: id, ip }, tx);
    });
  }

  /** The activities the child could not do, by domain (the base of the errors report, Feature 3). */
  async errors(actor: AuthUser, id: string) {
    const a = await this.loadAssessment(id);
    await this.access(actor, a, 'see');
    const rows = await this.db.many<ItemRow & { name_ar: string; name_en: string; sort_order: number }>(
      `SELECT i.id, i.domain_id, i.position, i.item_no, i.age_label, i.age_from_months, i.age_to_months, i.text_ar, i.text_en,
              i.result, i.answered_at, i.mastered_at, d.name_ar, d.name_en, ad.sort_order
         FROM assessment_items i
         JOIN portage_domains d ON d.id = i.domain_id
         JOIN assessment_domains ad ON ad.assessment_id = i.assessment_id AND ad.domain_id = i.domain_id
        WHERE i.assessment_id = $1 AND i.result = 'fail'
        ORDER BY ad.sort_order, i.position`,
      [id],
    );
    const groups = new Map<string, { domainId: string; nameAr: string; nameEn: string; items: unknown[] }>();
    for (const r of rows) {
      const g = groups.get(r.domain_id) ?? { domainId: r.domain_id, nameAr: r.name_ar, nameEn: r.name_en, items: [] };
      g.items.push({
        id: r.id,
        position: r.position,
        itemNo: r.item_no,
        ageLabel: r.age_label,
        textAr: r.text_ar,
        textEn: r.text_en,
        // Feature 4: mastered later (after a weekly plan); shown with a check and no longer an error.
        mastered: r.mastered_at !== null,
        masteredAt: r.mastered_at,
      });
      groups.set(r.domain_id, g);
    }
    const mastered = rows.filter((r) => r.mastered_at !== null).length;
    return { assessmentId: id, status: a.status, total: rows.length - mastered, mastered, domains: [...groups.values()] };
  }

  // ------------------------------------------------------------ demo data (showcase center for guests)

  /**
   * Builds a sample assessment with plausible answers: in each domain the child passes the first part,
   * then fails until the stop rule triggers. `finish` closes it.
   */
  async seedDemo(childId: string, startedBy: string, finish: boolean): Promise<void> {
    const ref = await this.profile.childRef(childId);
    await this.db.tx(async (tx) => {
      const id = uuidv7();
      await this.createSnapshot(id, ref, startedBy, tx);
      const stopAfter = this.env.assessmentStopAfter;
      for (const d of await this.domainRows(id, tx)) {
        const rows = await this.itemRows(id, d.domain_id, tx);
        if (!rows.length) continue;
        const passUntil = Math.floor(rows.length * (finish ? 0.55 : 0.35));
        const results: Result[] = rows.map((_, i) => {
          if (i < passUntil) return i % 7 === 5 ? 'fail' : 'pass';
          if (!finish && i >= passUntil + 4) return null;
          return i < passUntil + stopAfter ? 'fail' : null;
        });
        const ev = evaluateDomain(results, stopAfter);
        for (let i = 0; i < rows.length; i++) {
          if (results[i] === null || (ev.stoppedAt !== null && i > ev.stoppedAt)) continue;
          await this.db.exec('UPDATE assessment_items SET result = $2, answered_at = now(), answered_by = $3 WHERE id = $1', [rows[i].id, results[i], startedBy], tx);
        }
        await this.db.exec(
          `UPDATE assessment_domains SET status = $3, passed = $4, failed = $5, consecutive_fails = $6, stopped_at_position = $7,
                  finished_at = CASE WHEN $3 IN ('stopped', 'completed') THEN now() ELSE NULL END
            WHERE assessment_id = $1 AND domain_id = $2`,
          [id, d.domain_id, ev.status, ev.passed, ev.failed, ev.consecutiveFails, ev.stoppedAt === null ? null : ev.stoppedAt + 1],
          tx,
        );
      }
      if (finish) {
        await this.db.exec("UPDATE assessments SET status = 'completed', completed_at = now(), completed_by = $2 WHERE id = $1", [id, startedBy], tx);
      }
    });
  }

  validateResult(v: unknown): Result {
    if (v === null || v === 'pass' || v === 'fail') return v;
    throw badRequest('VALIDATION_FAILED', 'result must be "pass", "fail" or null', { result: 'invalid' });
  }
}
