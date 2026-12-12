import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DbService } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { AiProvider } from '../ai/ai.provider';
import { APP_ENV, AppEnv } from '../config/env';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, isCenterAdmin, isPlatform } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import { GUIDE_MAX_MONTHS, GUIDE_PROMPT_VERSION, GUIDE_SCHEMA, buildGuidePrompt, guideKey, validateGuide } from '../common/portage/activity-guides';

interface ActivityRow {
  id: string;
  domain_id: string;
  name_ar: string;
  name_en: string;
  item_no: number;
  age_label: string | null;
  age_from_months: number;
  age_to_months: number;
  text_ar: string;
  notes: string | null;
}

interface JobRow {
  id: string;
  status: string;
  total: number;
  done: number;
  failed: number;
  last_error: string | null;
  domain_id: string | null;
  started_at: Date;
  finished_at: Date | null;
}

/**
 * Phase 9b: "how to practise" guides for the book's activities from birth to three years. The AI writes one draft
 * per activity (in a background run, one at a time); each center approves or edits a guide for itself; families
 * see approved guides only, in the weekly plan. No child data is ever sent.
 */
@Injectable()
export class ActivityGuidesService implements OnModuleInit {
  private readonly logger = new Logger(ActivityGuidesService.name);
  private running = false;

  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly ai: AiProvider,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  /** A run cut by a restart is marked stopped, so a new one can start. */
  async onModuleInit(): Promise<void> {
    await this.db.exec("UPDATE guide_jobs SET status = 'stopped', finished_at = now() WHERE status = 'running'").catch(() => undefined);
  }

  private activities(domainId?: string) {
    return this.db.many<ActivityRow>(
      `SELECT a.id, a.domain_id, d.name_ar, d.name_en, a.item_no, a.age_label, a.age_from_months, a.age_to_months, a.text_ar, a.notes
         FROM portage_activities a JOIN portage_domains d ON d.id = a.domain_id
        WHERE a.deleted_at IS NULL AND a.age_from_months < $1 AND ($2::text IS NULL OR a.domain_id = $2)
        ORDER BY d.sort_order, a.item_no`,
      [GUIDE_MAX_MONTHS, domainId ?? null],
    );
  }

  private staffCenter(actor: AuthUser): string {
    if (!actor.centerId || isPlatform(actor) || actor.role === 'child') throw notFound('Guide');
    return actor.centerId;
  }

  /** Staff of a center: every activity from birth to three years with its guide (the center's approved copy, else the draft). */
  async list(actor: AuthUser, domainId?: string) {
    const centerId = this.staffCenter(actor);
    const acts = await this.activities(domainId);
    const guides = await this.db.many<{
      id: string; guide_key: string; content: unknown; source_model: string; created_at: Date;
      c_content: unknown | null; c_edited: boolean | null; approved_at: Date | null; approved_by_name: string | null; approved_guide_id: string | null;
    }>(
      `SELECT g.id, g.guide_key, g.content, g.source_model, g.created_at,
              cg.content AS c_content, cg.edited AS c_edited, cg.approved_at, u.display_name AS approved_by_name, cg.guide_id AS approved_guide_id
         FROM activity_guides g
         LEFT JOIN center_guides cg ON cg.center_id = $1 AND cg.guide_key = g.guide_key
         LEFT JOIN users u ON u.id = cg.approved_by
        WHERE g.status = 'current'`,
      [centerId],
    );
    const byKey = new Map(guides.map((g) => [g.guide_key, g]));
    const items = acts.map((a) => {
      const g = byKey.get(guideKey(a.domain_id, a.item_no, a.text_ar));
      return {
        activityId: a.id,
        domainId: a.domain_id,
        itemNo: a.item_no,
        ageLabel: a.age_label,
        textAr: a.text_ar,
        guide: g
          ? {
              id: g.id,
              approved: g.approved_at !== null,
              // A newer draft than the approved copy: the reviewer may want to look again.
              newerDraft: g.approved_guide_id !== null && g.approved_guide_id !== g.id,
              content: g.c_content ?? g.content,
              draft: g.content,
              edited: g.c_edited ?? false,
              sourceModel: g.source_model,
              createdAt: g.created_at,
              approvedAt: g.approved_at,
              approvedByName: g.approved_by_name,
            }
          : null,
      };
    });
    const job = await this.lastJob();
    return {
      aiEnabled: this.ai.isConfigured,
      canGenerate: isCenterAdmin(actor),
      total: items.length,
      withGuide: items.filter((i) => i.guide).length,
      approved: items.filter((i) => i.guide?.approved).length,
      job,
      items,
    };
  }

  private async lastJob() {
    const j = await this.db.one<JobRow>('SELECT id, status, total, done, failed, last_error, domain_id, started_at, finished_at FROM guide_jobs ORDER BY started_at DESC LIMIT 1');
    return j ? { id: j.id, status: j.status, total: j.total, done: j.done, failed: j.failed, lastError: j.last_error, domainId: j.domain_id, startedAt: j.started_at, finishedAt: j.finished_at } : null;
  }

  async job(actor: AuthUser) {
    if (!isPlatform(actor) && !isCenterAdmin(actor)) throw notFound('Job');
    return { aiEnabled: this.ai.isConfigured, job: await this.lastJob() };
  }

  private async generatedToday(): Promise<number> {
    const r = await this.db.one<{ n: number }>("SELECT count(*)::int AS n FROM activity_guides WHERE created_at >= date_trunc('day', now())");
    return r?.n ?? 0;
  }

  /** Writes one activity's guide with the AI and makes it the current draft. */
  private async writeOne(a: ActivityRow, actorId: string | null): Promise<string> {
    const prompt = buildGuidePrompt({
      domainNameAr: a.name_ar,
      domainNameEn: a.name_en,
      itemNo: a.item_no,
      ageLabel: a.age_label,
      ageFromMonths: a.age_from_months,
      ageToMonths: a.age_to_months,
      textAr: a.text_ar,
      bookNote: a.notes,
    });
    let data: unknown;
    let model = '';
    let problems = [] as ReturnType<typeof validateGuide>;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.ai.json({ ...prompt, schema: GUIDE_SCHEMA, maxTokens: 1500, hint: { guideText: a.text_ar } });
      data = res.data;
      model = res.model;
      problems = validateGuide(data);
      if (problems.length === 0) break;
    }
    if (problems.length) {
      throw new AppError(422, 'GUIDE_INVALID', 'The AI answer did not pass the checks', Object.fromEntries(problems.slice(0, 8).map((p) => [p.path, p.problem])));
    }
    const key = guideKey(a.domain_id, a.item_no, a.text_ar);
    const id = uuidv7();
    await this.db.tx(async (tx) => {
      await this.db.exec("UPDATE activity_guides SET status = 'replaced' WHERE guide_key = $1 AND status = 'current'", [key], tx);
      await this.db.exec(
        `INSERT INTO activity_guides (id, guide_key, domain_id, item_no, activity_text, content, source_model, prompt_version, created_by)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9)`,
        [id, key, a.domain_id, a.item_no, a.text_ar, JSON.stringify(data), model, GUIDE_PROMPT_VERSION, actorId],
        tx,
      );
    });
    return id;
  }

  /**
   * Starts a background run that writes the missing guides (or all, with `all`), optionally for one domain.
   * Center admins and the platform owner start it; one run at a time; the day's limit stops it early.
   */
  async startJob(actor: AuthUser, opts: { domainId?: string; all?: boolean }, ip?: string) {
    if (!isPlatform(actor) && !isCenterAdmin(actor)) throw notFound('Job');
    if (!this.ai.isConfigured) throw new AppError(503, 'AI_UNAVAILABLE', 'AI is not configured');
    if (this.running) throw new AppError(409, 'GUIDE_JOB_RUNNING', 'A generation run is already going');
    const acts = await this.activities(opts.domainId);
    const have = new Set(
      (await this.db.many<{ guide_key: string }>("SELECT guide_key FROM activity_guides WHERE status = 'current'")).map((r) => r.guide_key),
    );
    const todo = opts.all ? acts : acts.filter((a) => !have.has(guideKey(a.domain_id, a.item_no, a.text_ar)));
    const left = Math.max(0, this.env.ai.guidesDailyLimit - (await this.generatedToday()));
    if (todo.length > 0 && left === 0) throw new AppError(429, 'AI_LIMIT_REACHED', 'Today\'s limit of new guides was reached');
    const batch = todo.slice(0, left);
    const id = uuidv7();
    try {
      await this.db.exec(
        `INSERT INTO guide_jobs (id, requested_by, center_id, domain_id, total, status, finished_at)
         VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 = 0 THEN 'done' ELSE 'running' END, CASE WHEN $5 = 0 THEN now() END)`,
        [id, actor.id, actor.centerId, opts.domainId ?? null, batch.length],
      );
    } catch {
      throw new AppError(409, 'GUIDE_JOB_RUNNING', 'A generation run is already going');
    }
    await this.audit.log({ centerId: actor.centerId, actorId: actor.id, action: 'activity_guides.generation_started', entity: 'guide_job', entityId: id, ip, meta: { total: batch.length, domainId: opts.domainId ?? null } });
    if (batch.length > 0) {
      this.running = true;
      void this.run(id, batch, actor.id).finally(() => (this.running = false));
    }
    return this.lastJob();
  }

  private async run(jobId: string, batch: ActivityRow[], actorId: string) {
    let done = 0;
    let failed = 0;
    let lastError: string | null = null;
    const queue = [...batch];
    const worker = async () => {
      for (let a = queue.shift(); a; a = queue.shift()) {
        const stop = await this.db.one<{ status: string }>('SELECT status FROM guide_jobs WHERE id = $1', [jobId]);
        if (stop?.status !== 'running') return;
        try {
          await this.writeOne(a, actorId);
          done++;
        } catch (err) {
          failed++;
          lastError = err instanceof AppError ? String((err.getResponse() as { code?: string }).code ?? 'ERROR') : 'ERROR';
          if (lastError === 'AI_UNAVAILABLE' && failed >= 3 && done === 0) queue.length = 0; // the service is down: stop early
        }
        await this.db.exec('UPDATE guide_jobs SET done = $2, failed = $3, last_error = $4 WHERE id = $1', [jobId, done, failed, lastError]);
      }
    };
    try {
      await Promise.all([worker(), worker()]);
      await this.db.exec(
        "UPDATE guide_jobs SET status = CASE WHEN status = 'running' THEN (CASE WHEN $2 = 0 AND $3 > 0 THEN 'failed' ELSE 'done' END) ELSE status END, finished_at = now() WHERE id = $1",
        [jobId, done, failed],
      );
    } catch (err) {
      this.logger.error(`guide job ${jobId} crashed: ${(err as Error).message}`);
      await this.db.exec("UPDATE guide_jobs SET status = 'failed', finished_at = now() WHERE id = $1", [jobId]).catch(() => undefined);
    }
  }

  async stopJob(actor: AuthUser) {
    if (!isPlatform(actor) && !isCenterAdmin(actor)) throw notFound('Job');
    await this.db.exec("UPDATE guide_jobs SET status = 'stopped', finished_at = now() WHERE status = 'running'");
    return this.lastJob();
  }

  /** Rewrites one activity's guide now (a specialist who wants a better draft). The center's approved copy stays until re-approved. */
  async regenerate(actor: AuthUser, activityId: string, ip?: string) {
    this.staffCenter(actor);
    if (!this.ai.isConfigured) throw new AppError(503, 'AI_UNAVAILABLE', 'AI is not configured');
    if ((await this.generatedToday()) >= this.env.ai.guidesDailyLimit) throw new AppError(429, 'AI_LIMIT_REACHED', 'Today\'s limit of new guides was reached');
    const a = (await this.activities()).find((x) => x.id === activityId);
    if (!a) throw notFound('Activity');
    const id = await this.writeOne(a, actor.id);
    await this.audit.log({ centerId: actor.centerId, actorId: actor.id, action: 'activity_guides.regenerated', entity: 'activity_guide', entityId: id, ip, meta: { itemNo: a.item_no, domainId: a.domain_id } });
    return { id };
  }

  /** The center approves a guide (as written, or with the specialist's edits) for its families. */
  async approve(actor: AuthUser, guideId: string, content: unknown | undefined, ip?: string) {
    const centerId = this.staffCenter(actor);
    const g = await this.db.one<{ id: string; guide_key: string; content: unknown }>('SELECT id, guide_key, content FROM activity_guides WHERE id = $1', [guideId]);
    if (!g) throw notFound('Guide');
    const final = content ?? g.content;
    const problems = validateGuide(final);
    if (problems.length) throw badRequest('GUIDE_INVALID', 'The guide has problems', Object.fromEntries(problems.slice(0, 8).map((p) => [p.path, p.problem])));
    const edited = content !== undefined && JSON.stringify(content) !== JSON.stringify(g.content);
    await this.db.tx(async (tx) => {
      await this.db.exec(
        `INSERT INTO center_guides (center_id, guide_id, guide_key, content, edited, approved_by, approved_at)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6, now())
         ON CONFLICT (center_id, guide_key) DO UPDATE SET guide_id = EXCLUDED.guide_id, content = EXCLUDED.content, edited = EXCLUDED.edited,
           approved_by = EXCLUDED.approved_by, approved_at = now()`,
        [centerId, g.id, g.guide_key, JSON.stringify(final), edited, actor.id],
        tx,
      );
      await this.audit.log({ centerId, actorId: actor.id, action: 'activity_guides.approved', entity: 'activity_guide', entityId: g.id, ip, meta: { edited } }, tx);
    });
    return { ok: true };
  }

  async withdraw(actor: AuthUser, guideId: string, ip?: string) {
    const centerId = this.staffCenter(actor);
    const g = await this.db.one<{ guide_key: string }>('SELECT guide_key FROM activity_guides WHERE id = $1', [guideId]);
    if (!g) throw notFound('Guide');
    await this.db.exec('DELETE FROM center_guides WHERE center_id = $1 AND guide_key = $2', [centerId, g.guide_key]);
    await this.audit.log({ centerId, actorId: actor.id, action: 'activity_guides.withdrawn', entity: 'activity_guide', entityId: guideId, ip });
  }
}
