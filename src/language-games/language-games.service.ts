import { Inject, Injectable } from '@nestjs/common';
import { DbService, Queryable } from '../database/db.service';
import { AuditService } from '../audit/audit.service';
import { ProfileService } from '../profile/profile.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AiProvider } from '../ai/ai.provider';
import { APP_ENV, AppEnv } from '../config/env';
import { AppError, badRequest, notFound } from '../common/errors/app-error';
import { AuthUser, ChildRef, canManageChild, canSeeChild } from '../common/auth/auth-user';
import { uuidv7 } from '../common/text/ids';
import {
  GameType,
  PROMPT_VERSION,
  buildPrompt,
  checkAttempt,
  cleanNote,
  gameSchema,
  gameTypesFor,
  validateGame,
} from '../common/portage/language-games';
import { AttemptDto, GenerateGameDto, UpdateGameDto } from './language-games.dto';

interface GameRow {
  id: string;
  center_id: string;
  child_id: string;
  plan_id: string;
  plan_item_id: string;
  item_no: number;
  game_type: GameType;
  content: unknown;
  status: 'draft' | 'approved' | 'archived';
  source_model: string;
  prompt_version: string;
  edited: boolean;
  created_by_name: string | null;
  approved_by_name: string | null;
  approved_at: Date | null;
  created_at: Date;
  updated_at: Date;
  plays: number;
  last_played_at: Date | null;
  best_correct: number | null;
  best_total: number | null;
}

interface ItemRow {
  id: string;
  plan_id: string;
  item_no: number;
  domain_id: string;
  text_ar: string;
  age_from_months: number;
}

const GAME_SELECT = `
  SELECT g.id, g.center_id, g.child_id, g.plan_id, g.plan_item_id, g.item_no, g.game_type, g.content, g.status,
         g.source_model, g.prompt_version, g.edited, cu.display_name AS created_by_name, au.display_name AS approved_by_name,
         g.approved_at, g.created_at, g.updated_at,
         (SELECT count(*)::int FROM language_game_attempts a WHERE a.center_id = g.center_id AND a.game_id = g.id) AS plays,
         (SELECT max(a.played_at) FROM language_game_attempts a WHERE a.center_id = g.center_id AND a.game_id = g.id) AS last_played_at,
         b.correct AS best_correct, b.total AS best_total
    FROM language_games g
    LEFT JOIN users cu ON cu.id = g.created_by
    LEFT JOIN users au ON au.id = g.approved_by
    LEFT JOIN LATERAL (
      SELECT a.correct, a.total FROM language_game_attempts a
       WHERE a.center_id = g.center_id AND a.game_id = g.id
       ORDER BY a.correct::float / a.total DESC, a.played_at DESC LIMIT 1
    ) b ON true`;

/**
 * Phase 9: AI-written language games attached to activities of a weekly plan (Portage language domain, 3-6 years).
 * The specialist generates a draft, edits or regenerates it, and approves it; the child account sees approved
 * games only and records its plays. Nothing here touches the assessment, the plan's home marks or the
 * specialist's verification.
 */
@Injectable()
export class LanguageGamesService {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly profile: ProfileService,
    private readonly notifications: NotificationsService,
    private readonly ai: AiProvider,
    @Inject(APP_ENV) private readonly env: AppEnv,
  ) {}

  private async childOf(planId: string, db?: Queryable) {
    const p = await this.db.one<{ id: string; center_id: string; child_id: string; status: 'active' | 'archived' }>(
      'SELECT id, center_id, child_id, status FROM weekly_plans WHERE id = $1',
      [planId],
      db,
    );
    if (!p) throw notFound('Plan');
    const ref = await this.profile.childRef(p.child_id, db).catch(() => null);
    if (!ref) throw notFound('Plan');
    return { p, ref };
  }

  private see(actor: AuthUser, ref: ChildRef) {
    if (!canSeeChild(actor, ref)) throw notFound('Plan');
  }

  private manage(actor: AuthUser, ref: ChildRef) {
    if (!canManageChild(actor, ref)) throw notFound('Plan');
  }

  private view(g: GameRow, staff: boolean) {
    return {
      id: g.id,
      planId: g.plan_id,
      planItemId: g.plan_item_id,
      itemNo: g.item_no,
      gameType: g.game_type,
      status: g.status,
      content: g.content,
      approvedAt: g.approved_at,
      plays: g.plays,
      lastPlayedAt: g.last_played_at,
      best: g.best_total ? { correct: g.best_correct, total: g.best_total } : null,
      // Where the words came from: shown to staff so a reviewer knows what a person checked.
      ...(staff
        ? {
            sourceModel: g.source_model,
            promptVersion: g.prompt_version,
            edited: g.edited,
            createdByName: g.created_by_name,
            approvedByName: g.approved_by_name,
            createdAt: g.created_at,
            updatedAt: g.updated_at,
          }
        : {}),
    };
  }

  private async items(planId: string, db?: Queryable): Promise<ItemRow[]> {
    return this.db.many<ItemRow>(
      `SELECT i.id, i.plan_id, i.item_no, i.domain_id, i.text_ar, ai.age_from_months
         FROM weekly_plan_items i JOIN assessment_items ai ON ai.id = i.assessment_item_id
        WHERE i.plan_id = $1 ORDER BY i.position`,
      [planId],
      db,
    );
  }

  /**
   * The plan's games. Staff: every draft and approved game, plus which activities can get one and whether AI is
   * on. The child account: approved games only.
   */
  async forPlan(actor: AuthUser, planId: string) {
    const { p, ref } = await this.childOf(planId);
    this.see(actor, ref);
    const staff = actor.role !== 'child';
    const rows = await this.db.many<GameRow>(
      `${GAME_SELECT} WHERE g.center_id = $1 AND g.plan_id = $2 AND g.status ${staff ? "<> 'archived'" : "= 'approved'"} ORDER BY g.created_at DESC`,
      [p.center_id, planId],
    );
    const games = rows.map((g) => this.view(g, staff));
    if (!staff) return { games };
    const eligible = (await this.items(planId))
      .map((i) => ({ planItemId: i.id, itemNo: i.item_no, gameTypes: gameTypesFor({ domainId: i.domain_id, itemNo: i.item_no, ageFromMonths: i.age_from_months }) }))
      .filter((e) => e.gameTypes.length > 0);
    return { aiEnabled: this.ai.isConfigured, eligible, games };
  }

  /** Writes a new draft for one activity of the plan with the AI (the specialist reviews it before the child sees it). */
  async generate(actor: AuthUser, planId: string, planItemId: string, dto: GenerateGameDto, ip?: string) {
    if (!this.ai.isConfigured) throw new AppError(503, 'AI_UNAVAILABLE', 'AI is not configured');
    const { p, ref } = await this.childOf(planId);
    this.manage(actor, ref);
    if (p.status !== 'active') throw new AppError(409, 'PLAN_ARCHIVED', 'This plan was replaced by a newer one');
    const item = (await this.items(planId)).find((i) => i.id === planItemId);
    if (!item) throw notFound('Plan item');
    const types = gameTypesFor({ domainId: item.domain_id, itemNo: item.item_no, ageFromMonths: item.age_from_months });
    if (types.length === 0) throw badRequest('GAME_NOT_ELIGIBLE', 'This activity has no interactive game');
    const type = dto.gameType ?? types[0];
    if (!types.includes(type)) throw badRequest('GAME_NOT_ELIGIBLE', 'This game type does not fit this activity', { gameType: 'invalid' });

    // Cost guard: games written today by the center.
    const today = await this.db.one<{ n: number }>(
      "SELECT count(*)::int AS n FROM language_games WHERE center_id = $1 AND created_at >= date_trunc('day', now())",
      [p.center_id],
    );
    if ((today?.n ?? 0) >= this.env.ai.dailyLimit) throw new AppError(429, 'AI_LIMIT_REACHED', 'The center reached today\'s limit of new games');

    const child = await this.db.one<{ age_months: number }>(
      "SELECT (date_part('year', age(birth_date)) * 12 + date_part('month', age(birth_date)))::int AS age_months FROM children WHERE user_id = $1",
      [p.child_id],
    );
    const prompt = buildPrompt({ type, itemNo: item.item_no, itemText: item.text_ar, ageMonths: child?.age_months ?? 48, note: cleanNote(dto.note) });

    // One retry when the answer breaks a rule the schema cannot express (length, words, answer index).
    let content: unknown;
    let model = '';
    let problems: ReturnType<typeof validateGame> = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.ai.json({ ...prompt, schema: gameSchema(type), maxTokens: 2500, hint: { gameType: type } });
      problems = validateGame(type, res.data);
      content = res.data;
      model = res.model;
      if (problems.length === 0) break;
    }
    if (problems.length > 0) {
      throw new AppError(422, 'GAME_INVALID', 'The AI answer did not pass the checks; try again', Object.fromEntries(problems.slice(0, 8).map((x) => [x.path, x.problem])));
    }

    const id = uuidv7();
    await this.db.tx(async (tx) => {
      await this.db.exec(
        `INSERT INTO language_games (id, center_id, child_id, plan_id, plan_item_id, item_no, game_type, content, source_model, prompt_version, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11)`,
        [id, p.center_id, p.child_id, planId, planItemId, item.item_no, type, JSON.stringify(content), model, PROMPT_VERSION, actor.id],
        tx,
      );
      await this.audit.log(
        { centerId: p.center_id, actorId: actor.id, action: 'language_game.generated', entity: 'language_game', entityId: id, ip, meta: { plan: planId, itemNo: item.item_no, type, model } },
        tx,
      );
    });
    return this.get(actor, id);
  }

  private async lock(id: string, tx: Queryable) {
    const g = await this.db.one<{ id: string; center_id: string; child_id: string; plan_id: string; plan_item_id: string; item_no: number; game_type: GameType; status: string }>(
      'SELECT id, center_id, child_id, plan_id, plan_item_id, item_no, game_type, status FROM language_games WHERE id = $1 FOR UPDATE',
      [id],
      tx,
    );
    if (!g) throw notFound('Game');
    return g;
  }

  async get(actor: AuthUser, id: string) {
    const g = await this.db.one<GameRow>(`${GAME_SELECT} WHERE g.id = $1`, [id]);
    if (!g) throw notFound('Game');
    const ref = await this.profile.childRef(g.child_id).catch(() => null);
    if (!ref || !canSeeChild(actor, ref)) throw notFound('Game');
    const staff = actor.role !== 'child';
    if (!staff && g.status !== 'approved') throw notFound('Game');
    return this.view(g, staff);
  }

  /** The specialist's edit. An approved game goes back to draft until approved again. */
  async update(actor: AuthUser, id: string, dto: UpdateGameDto, ip?: string) {
    await this.db.tx(async (tx) => {
      const g = await this.lock(id, tx);
      const ref = await this.profile.childRef(g.child_id, tx).catch(() => null);
      if (!ref || !canManageChild(actor, ref)) throw notFound('Game');
      if (g.status === 'archived') throw notFound('Game');
      const problems = validateGame(g.game_type, dto.content);
      if (problems.length) throw badRequest('GAME_INVALID', 'The game has problems', Object.fromEntries(problems.slice(0, 8).map((x) => [x.path, x.problem])));
      await this.db.exec(
        `UPDATE language_games SET content = $2::jsonb, edited = true, status = 'draft', approved_by = NULL, approved_at = NULL, updated_at = now() WHERE id = $1`,
        [id, JSON.stringify(dto.content)],
        tx,
      );
      await this.audit.log({ centerId: g.center_id, actorId: actor.id, action: 'language_game.edited', entity: 'language_game', entityId: id, ip }, tx);
    });
    return this.get(actor, id);
  }

  /** The specialist approves: the child account sees it (the activity's previous approved game is archived). */
  async approve(actor: AuthUser, id: string, ip?: string) {
    await this.db.tx(async (tx) => {
      const g = await this.lock(id, tx);
      const ref = await this.profile.childRef(g.child_id, tx).catch(() => null);
      if (!ref || !canManageChild(actor, ref)) throw notFound('Game');
      if (g.status === 'archived') throw notFound('Game');
      const plan = await this.db.one<{ status: string }>('SELECT status FROM weekly_plans WHERE id = $1', [g.plan_id], tx);
      if (plan?.status !== 'active') throw new AppError(409, 'PLAN_ARCHIVED', 'This plan was replaced by a newer one');
      if (g.status === 'approved') return;
      await this.db.exec(
        `UPDATE language_games SET status = 'archived', updated_at = now() WHERE plan_item_id = $1 AND status = 'approved' AND id <> $2`,
        [g.plan_item_id, id],
        tx,
      );
      await this.db.exec(
        `UPDATE language_games SET status = 'approved', approved_by = $2, approved_at = now(), updated_at = now() WHERE id = $1`,
        [id, actor.id],
        tx,
      );
      await this.audit.log({ centerId: g.center_id, actorId: actor.id, action: 'language_game.approved', entity: 'language_game', entityId: id, ip, meta: { itemNo: g.item_no } }, tx);
      await this.notifications.notify(
        { centerId: g.center_id, userId: g.child_id, kind: 'game_ready', entity: 'weekly_plan', entityId: g.plan_id, childId: g.child_id, data: { itemNo: g.item_no } },
        tx,
      );
    });
    return this.get(actor, id);
  }

  /** Removes a game from the plan (kept, archived, with its plays). */
  async archive(actor: AuthUser, id: string, ip?: string) {
    await this.db.tx(async (tx) => {
      const g = await this.lock(id, tx);
      const ref = await this.profile.childRef(g.child_id, tx).catch(() => null);
      if (!ref || !canManageChild(actor, ref)) throw notFound('Game');
      if (g.status === 'archived') return;
      await this.db.exec(`UPDATE language_games SET status = 'archived', updated_at = now() WHERE id = $1`, [id], tx);
      await this.audit.log({ centerId: g.center_id, actorId: actor.id, action: 'language_game.archived', entity: 'language_game', entityId: id, ip }, tx);
    });
  }

  /** The child account records one play. Never a mastery: the specialist still re-tests in the session. */
  async attempt(actor: AuthUser, id: string, dto: AttemptDto) {
    if (!checkAttempt(dto)) throw badRequest('VALIDATION_FAILED', 'correct must be between 0 and total', { correct: 'invalid' });
    const g = await this.db.one<{ id: string; center_id: string; child_id: string; status: string }>(
      'SELECT id, center_id, child_id, status FROM language_games WHERE id = $1',
      [id],
    );
    if (!g || g.status !== 'approved' || actor.role !== 'child' || actor.id !== g.child_id) throw notFound('Game');
    await this.db.exec(
      `INSERT INTO language_game_attempts (id, center_id, game_id, child_id, total, correct, duration_sec) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [uuidv7(), g.center_id, id, g.child_id, dto.total, dto.correct, dto.durationSec],
    );
    return this.get(actor, id);
  }
}
