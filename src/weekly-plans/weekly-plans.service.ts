import { Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService } from '../profile/profile.service';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, ChildRef, canManageChild, canSeeChild } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import { FailedItem, checkPlanSelection } from '../common/portage/plan-rules';
import { CreatePlanDto } from './weekly-plans.dto';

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
      `SELECT i.plan_id, i.id, i.assessment_item_id, i.domain_id, d.name_ar, d.name_en, i.position, i.item_no, i.age_label, i.text_ar, i.text_en
         FROM weekly_plan_items i JOIN portage_domains d ON d.id = i.domain_id
        WHERE i.plan_id = ANY($1::uuid[])
        ORDER BY i.plan_id, i.position`,
      [plans.map((p) => p.id)],
      db,
    );
    return plans.map((p) => {
      const domains: { domainId: string; nameAr: string; nameEn: string; items: unknown[] }[] = [];
      for (const it of items.filter((i) => i.plan_id === p.id)) {
        let g = domains.find((x) => x.domainId === it.domain_id);
        if (!g) domains.push((g = { domainId: it.domain_id, nameAr: it.name_ar, nameEn: it.name_en, items: [] }));
        g.items.push({ id: it.id, assessmentItemId: it.assessment_item_id, itemNo: it.item_no, ageLabel: it.age_label, textAr: it.text_ar, textEn: it.text_en });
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
      const failed = await this.db.many<{ id: string; domain_id: string; sort_order: number; position: number; item_no: number; age_label: string | null; text_ar: string; text_en: string | null }>(
        `SELECT i.id, i.domain_id, ad.sort_order, i.position, i.item_no, i.age_label, i.text_ar, i.text_en
           FROM assessment_items i
           JOIN assessment_domains ad ON ad.assessment_id = i.assessment_id AND ad.domain_id = i.domain_id
          WHERE i.assessment_id = $1 AND i.result = 'fail'`,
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
      let pos = 0;
      for (const it of check.items) {
        const f = byId.get(it.id)!;
        await this.db.exec(
          `INSERT INTO weekly_plan_items (id, plan_id, assessment_item_id, domain_id, position, item_no, age_label, text_ar, text_en)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [uuidv7(), planId, f.id, f.domain_id, ++pos, f.item_no, f.age_label, f.text_ar, f.text_en],
          tx,
        );
      }
      await this.audit.log(
        { centerId: ref.centerId, actorId: actor.id, action: 'weekly_plan.created', entity: 'weekly_plan', entityId: planId, ip, meta: { items: pos, domains: check.domains } },
        tx,
      );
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
