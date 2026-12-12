import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService } from '../profile/profile.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, ChildRef, canManageChild, canSeeChild } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import {
  CheckResult,
  FailedItem,
  HomeStatus,
  checkPlanSelection,
  masteryChange,
  parseCheckResult,
  parseHomeStatus,
  planProgress,
} from '../common/portage/plan-rules';
import { CreatePlanDto } from './weekly-plans.dto';
import { GUIDE_KEY_SQL, guideKey } from '../common/portage/activity-guides';

interface PlanRow {
  id: string;
  center_id: string;
  child_id: string;
  child_name: string | null;
  assessment_id: string;
  created_by: string;
  created_by_name: string | null;
  week_start: string;
  notes: string | null;
  status: 'active' | 'archived';
  created_at: Date;
  archived_at: Date | null;
}

interface PlanItemRow {
  plan_id: string;
  id: string;
  assessment_item_id: string;
  domain_id: string;
  name_ar: string;
  name_en: string;
  position: number;
  item_no: number;
  age_label: string | null;
  text_ar: string;
  text_en: string | null;
  home_status: HomeStatus | null;
  home_marked_at: Date | null;
  check_result: CheckResult | null;
  checked_at: Date | null;
  checked_by_name: string | null;
  mastered_at: Date | null;
  explanation: string | null;
  guide: unknown | null;
}

const PLAN_SELECT = `
  SELECT p.id, p.center_id, p.child_id, ch.full_name AS child_name, p.assessment_id, p.created_by, u.display_name AS created_by_name,
         to_char(p.week_start, 'YYYY-MM-DD') AS week_start, p.notes, p.status, p.created_at, p.archived_at
    FROM weekly_plans p
    LEFT JOIN children ch ON ch.user_id = p.child_id
    LEFT JOIN users u ON u.id = p.created_by`;

/**
 * Feature 3: from the errors report the specialist picks failed activities for the child's weekly home plan.
 * Creating a plan archives the child's previous active plan (one active plan per child).
 */
@Injectable()
export class WeeklyPlansService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly profile: ProfileService,
    private readonly notifications: NotificationsService,
  ) {}

  private async access(actor: AuthUser, childId: string, mode: 'see' | 'manage', db?: Queryable): Promise<ChildRef> {
    const ref = await this.profile.childRef(childId, db).catch(() => null);
    if (!ref) throw notFound('Child');
    const ok = mode === 'manage' ? canManageChild(actor, ref) : canSeeChild(actor, ref);
    if (!ok) throw notFound('Child');
    return ref;
  }

  private async view(plans: PlanRow[], db: Queryable = this.db.pool) {
    if (plans.length === 0) return [];
    const items = await this.db.many<PlanItemRow>(
      `SELECT i.plan_id, i.id, i.assessment_item_id, i.domain_id, d.name_ar, d.name_en, i.position, i.item_no, i.age_label, i.text_ar, i.text_en,
              i.home_status, i.home_marked_at, i.check_result, i.checked_at, cu.display_name AS checked_by_name,
              sa.acquired_at AS mastered_at, i.explanation, cg.content AS guide
         FROM weekly_plan_items i
         JOIN weekly_plans wp ON wp.id = i.plan_id
         LEFT JOIN center_guides cg ON cg.center_id = wp.center_id AND cg.guide_key = ${GUIDE_KEY_SQL('i.domain_id', 'i.item_no::text', 'i.text_ar')}
         JOIN portage_domains d ON d.id = i.domain_id
         LEFT JOIN skill_acquisitions sa ON sa.assessment_item_id = i.assessment_item_id
         LEFT JOIN users cu ON cu.id = i.checked_by
        WHERE i.plan_id = ANY($1::uuid[])
        ORDER BY i.plan_id, i.position`,
      [plans.map((p) => p.id)],
      db,
    );
    return plans.map((p) => {
      const domains: { domainId: string; nameAr: string; nameEn: string; items: unknown[] }[] = [];
      const mine = items.filter((i) => i.plan_id === p.id);
      for (const it of mine) {
        let g = domains.find((x) => x.domainId === it.domain_id);
        if (!g) domains.push((g = { domainId: it.domain_id, nameAr: it.name_ar, nameEn: it.name_en, items: [] }));
        g.items.push({
          id: it.id,
          assessmentItemId: it.assessment_item_id,
          itemNo: it.item_no,
          ageLabel: it.age_label,
          textAr: it.text_ar,
          textEn: it.text_en,
          // Phase 8: what the family should do, in plain words (from the book's notes or the specialist).
          explanation: it.explanation,
          // Phase 9b: the center's approved step-by-step guide for this activity, when there is one.
          guide: it.guide,
          // Feature 4: the guardian's mark during the week and the specialist's re-test.
          homeStatus: it.home_status,
          homeMarkedAt: it.home_marked_at,
          checkResult: it.check_result,
          checkedAt: it.checked_at,
          checkedByName: it.checked_by_name,
          mastered: it.mastered_at !== null,
          masteredAt: it.mastered_at,
        });
      }
      return {
        id: p.id,
        childId: p.child_id,
        childName: p.child_name,
        assessmentId: p.assessment_id,
        createdBy: p.created_by,
        createdByName: p.created_by_name,
        weekStart: p.week_start,
        notes: p.notes,
        status: p.status,
        createdAt: p.created_at,
        archivedAt: p.archived_at,
        total: domains.reduce((n, g) => n + g.items.length, 0),
        progress: planProgress(mine.map((i) => ({ homeStatus: i.home_status, checkResult: i.check_result }))),
        domains,
      };
    });
  }

  async create(actor: AuthUser, assessmentId: string, dto: CreatePlanDto, ip?: string) {
    const planId = uuidv7();
    await this.db.tx(async (tx) => {
      const a = await this.db.one<{ id: string; center_id: string; child_id: string; status: string }>(
        'SELECT id, center_id, child_id, status FROM assessments WHERE id = $1 FOR UPDATE',
        [assessmentId],
        tx,
      );
      if (!a) throw notFound('Assessment');
      const ref = await this.access(actor, a.child_id, 'manage', tx).catch(() => {
        throw notFound('Assessment');
      });
      if (a.status !== 'completed') throw new AppError(409, 'ASSESSMENT_NOT_READY', 'Finish the assessment before making a plan');
      const failed = await this.db.many<{
        id: string; domain_id: string; sort_order: number; position: number; item_no: number; age_label: string | null;
        text_ar: string; text_en: string | null; notes: string | null;
      }>(
        `SELECT i.id, i.domain_id, ad.sort_order, i.position, i.item_no, i.age_label, i.text_ar, i.text_en, pa.notes
           FROM assessment_items i
           JOIN assessment_domains ad ON ad.assessment_id = i.assessment_id AND ad.domain_id = i.domain_id
           LEFT JOIN portage_activities pa ON pa.id = i.activity_id
          WHERE i.assessment_id = $1 AND i.result = 'fail'
            AND NOT EXISTS (SELECT 1 FROM skill_acquisitions sa WHERE sa.assessment_item_id = i.id)`,
        [assessmentId],
        tx,
      );
      const check = checkPlanSelection(
        dto.itemIds,
        failed.map((f): FailedItem => ({ id: f.id, domainId: f.domain_id, domainOrder: f.sort_order, position: f.position })),
      );
      if (!check.ok) {
        throw badRequest('PLAN_ITEMS_INVALID', 'Choose activities the child could not do in this assessment', {
          itemIds: check.reason,
          ...(check.ids ? { ids: check.ids.join(',') } : {}),
        });
      }
      // One active plan per child: the previous one is archived (its row stays for the history).
      await this.db.exec(
        "UPDATE weekly_plans SET status = 'archived', archived_at = now() WHERE child_id = $1 AND status = 'active'",
        [a.child_id],
        tx,
      );
      await this.db.exec(
        `INSERT INTO weekly_plans (id, center_id, child_id, assessment_id, created_by, week_start, notes)
         VALUES ($1, $2, $3, $4, $5, coalesce($6::date, current_date), $7)`,
        [planId, ref.centerId, a.child_id, assessmentId, actor.id, dto.weekStart ?? null, dto.notes?.trim() || null],
        tx,
      );
      const byId = new Map(failed.map((f) => [f.id, f]));
      // Phase 9b: the center's approved "how to practise" guides, by activity key.
      const approved = new Map(
        (
          await this.db.many<{ guide_key: string; summary: string | null }>(
            "SELECT guide_key, content->>'summary' AS summary FROM center_guides WHERE center_id = $1",
            [ref.centerId],
            tx,
          )
        ).map((g) => [g.guide_key, g.summary]),
      );
      let pos = 0;
      for (const it of check.items) {
        const f = byId.get(it.id)!;
        // Phase 8: every activity sent to the family carries an explanation: the specialist's words, the center's
        // approved guide (phase 9b), or the book's notes.
        const explanation =
          (dto.explanations?.[f.id] ?? '').trim() || approved.get(guideKey(f.domain_id, f.item_no, f.text_ar))?.trim() || f.notes?.trim() || null;
        await this.db.exec(
          `INSERT INTO weekly_plan_items (id, plan_id, assessment_item_id, domain_id, position, item_no, age_label, text_ar, text_en, explanation)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [uuidv7(), planId, f.id, f.domain_id, ++pos, f.item_no, f.age_label, f.text_ar, f.text_en, explanation?.slice(0, 1000) ?? null],
          tx,
        );
      }
      await this.audit.log(
        { centerId: ref.centerId, actorId: actor.id, action: 'weekly_plan.created', entity: 'weekly_plan', entityId: planId, ip, meta: { items: pos, domains: check.domains } },
        tx,
      );
      // The guardian (child account) is told a new plan arrived.
      await this.notifications.notify(
        { centerId: ref.centerId, userId: a.child_id, kind: 'plan_created', entity: 'weekly_plan', entityId: planId, childId: a.child_id, data: { total: pos } },
        tx,
      );
    });
    return this.get(actor, planId);
  }

  /** Locks the plan and one of its items for a follow-up change; 404 when either is missing. */
  private async lockItem(planId: string, itemId: string, tx: Queryable) {
    const p = await this.db.one<{ id: string; center_id: string; child_id: string; status: 'active' | 'archived' }>(
      'SELECT id, center_id, child_id, status FROM weekly_plans WHERE id = $1 FOR UPDATE',
      [planId],
      tx,
    );
    if (!p) throw notFound('Plan');
    const it = await this.db.one<{ id: string; assessment_item_id: string; domain_id: string; item_no: number; acquired: boolean; mastered_plan_id: string | null }>(
      `SELECT i.id, i.assessment_item_id, i.domain_id, i.item_no, (sa.assessment_item_id IS NOT NULL) AS acquired, sa.plan_id AS mastered_plan_id
         FROM weekly_plan_items i LEFT JOIN skill_acquisitions sa ON sa.assessment_item_id = i.assessment_item_id
        WHERE i.plan_id = $1 AND i.id = $2
          FOR UPDATE OF i`,
      [planId, itemId],
      tx,
    );
    return { p, it };
  }

  /**
   * Feature 4, the guardian at home: marks an activity of the active plan as done or not done this week
   * (null clears the mark). Only the child account marks; staff read the marks.
   */
  async markHome(actor: AuthUser, planId: string, itemId: string, value: unknown, ip?: string) {
    const status = parseHomeStatus(value);
    if (status === undefined) throw badRequest('VALIDATION_FAILED', 'status must be "done", "not_done" or null', { status: 'invalid' });
    await this.db.tx(async (tx) => {
      const { p, it } = await this.lockItem(planId, itemId, tx);
      if (actor.role !== 'child' || actor.id !== p.child_id) throw notFound('Plan');
      if (!it) throw notFound('Plan item');
      if (p.status !== 'active') throw new AppError(409, 'PLAN_ARCHIVED', 'This plan was replaced by a newer one');
      await this.db.exec(
        `UPDATE weekly_plan_items
            SET home_status = $2, home_marked_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END, home_marked_by = $3
          WHERE id = $1`,
        [it.id, status, status === null ? null : actor.id],
        tx,
      );
      await this.audit.log(
        { centerId: p.center_id, actorId: actor.id, action: 'weekly_plan.home_marked', entity: 'weekly_plan', entityId: p.id, ip, meta: { item: it.id, status } },
        tx,
      );
      // The child's specialist is told the guardian marked activities (merged per plan while unread).
      if (status !== null) {
        const sp = await this.db.one<{ specialist_id: string; full_name: string }>('SELECT specialist_id, full_name FROM children WHERE user_id = $1', [p.child_id], tx);
        if (sp) {
          await this.notifications.notify(
            { centerId: p.center_id, userId: sp.specialist_id, kind: 'home_marked', entity: 'weekly_plan', entityId: p.id, childId: p.child_id, data: { childName: sp.full_name } },
            tx,
          );
        }
      }
    });
    return this.get(actor, planId);
  }

  /**
   * Feature 4, the next session: the specialist re-tests an activity of the plan. "mastered" (acquired) moves the
   * activity out of the errors list; "not_yet" leaves it as an error. Phase 8: this updates the follow-up only
   * (the plan item and skill_acquisitions), never the assessment record, which changes only through a new
   * assessment. Works on active and archived plans, since the re-test may come after a new plan.
   */
  async check(actor: AuthUser, planId: string, itemId: string, value: unknown, ip?: string) {
    const result = parseCheckResult(value);
    if (result === undefined) throw badRequest('VALIDATION_FAILED', 'result must be "mastered", "not_yet" or null', { result: 'invalid' });
    await this.db.tx(async (tx) => {
      const { p, it } = await this.lockItem(planId, itemId, tx);
      await this.access(actor, p.child_id, 'manage', tx).catch(() => {
        throw notFound('Plan');
      });
      if (!it) throw notFound('Plan item');
      await this.db.exec(
        `UPDATE weekly_plan_items
            SET check_result = $2, checked_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() END, checked_by = $3
          WHERE id = $1`,
        [it.id, result, result === null ? null : actor.id],
        tx,
      );
      const change = masteryChange(result, { masteredPlanId: it.acquired ? (it.mastered_plan_id ?? 'other') : null }, p.id);
      if (change === 'set') {
        await this.db.exec(
          `INSERT INTO skill_acquisitions (assessment_item_id, center_id, child_id, domain_id, item_no, plan_id, acquired_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (assessment_item_id) DO NOTHING`,
          [it.assessment_item_id, p.center_id, p.child_id, it.domain_id, it.item_no, p.id, actor.id],
          tx,
        );
      } else if (change === 'clear') {
        await this.db.exec('DELETE FROM skill_acquisitions WHERE assessment_item_id = $1 AND plan_id = $2', [it.assessment_item_id, p.id], tx);
      }
      await this.audit.log(
        {
          centerId: p.center_id,
          actorId: actor.id,
          action: 'weekly_plan.item_checked',
          entity: 'weekly_plan',
          entityId: p.id,
          ip,
          meta: { item: it.id, result, mastery: change },
        },
        tx,
      );
      // The guardian is told when the specialist confirms an activity is mastered.
      if (change === 'set') {
        const item = await this.db.one<{ item_no: number; text_ar: string }>('SELECT item_no, text_ar FROM weekly_plan_items WHERE id = $1', [it.id], tx);
        await this.notifications.notify(
          { centerId: p.center_id, userId: p.child_id, kind: 'item_mastered', entity: 'weekly_plan', entityId: p.id, childId: p.child_id,
            data: { itemNo: item?.item_no ?? null, textAr: item?.text_ar ?? null } },
          tx,
        );
      }
    });
    return this.get(actor, planId);
  }

  async listForChild(actor: AuthUser, childId: string) {
    await this.access(actor, childId, 'see');
    const plans = await this.db.many<PlanRow>(`${PLAN_SELECT} WHERE p.child_id = $1 ORDER BY p.created_at DESC LIMIT 100`, [childId]);
    return this.view(plans);
  }

  async get(actor: AuthUser, id: string) {
    const p = await this.db.one<PlanRow>(`${PLAN_SELECT} WHERE p.id = $1`, [id]);
    if (!p) throw notFound('Plan');
    await this.access(actor, p.child_id, 'see').catch(() => {
      throw notFound('Plan');
    });
    return (await this.view([p]))[0];
  }
}
