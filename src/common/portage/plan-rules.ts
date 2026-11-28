/**
 * Weekly plan selection rules (pure, unit-tested). The specialist chooses activities the child failed;
 * the usual week is a few activities from one or two domains, but nothing forces that.
 */
export const PLAN_MAX_ITEMS = 20;

export interface FailedItem {
  id: string;
  domainId: string;
  domainOrder: number;
  position: number;
}

export type PlanCheck =
  | { ok: true; items: FailedItem[]; domains: string[] }
  | { ok: false; reason: 'empty' | 'too_many' | 'not_failed'; ids?: string[] };

/** Removes duplicates, checks every id is a failed item of the assessment, orders by domain then position. */
export function checkPlanSelection(selected: string[], failed: FailedItem[], max = PLAN_MAX_ITEMS): PlanCheck {
  const unique = [...new Set(selected.map((s) => s.toLowerCase()))];
  if (unique.length === 0) return { ok: false, reason: 'empty' };
  if (unique.length > max) return { ok: false, reason: 'too_many' };
  const byId = new Map(failed.map((f) => [f.id.toLowerCase(), f]));
  const missing = unique.filter((id) => !byId.has(id));
  if (missing.length) return { ok: false, reason: 'not_failed', ids: missing };
  const items = unique.map((id) => byId.get(id)!).sort((a, b) => a.domainOrder - b.domainOrder || a.position - b.position);
  return { ok: true, items, domains: [...new Set(items.map((i) => i.domainId))] };
}

// ------------------------------------------------------------ Feature 4: following the plan

/** What the guardian marks at home for one activity during the week. */
export type HomeStatus = 'done' | 'not_done';
/** What the specialist finds when re-testing the activity in the next session. */
export type CheckResult = 'mastered' | 'not_yet';

export interface PlanItemState {
  homeStatus: HomeStatus | null;
  checkResult: CheckResult | null;
}

export interface PlanProgress {
  total: number;
  homeDone: number;
  homeNotDone: number;
  homeOpen: number;
  mastered: number;
  notYet: number;
  /** Marked done at home and not re-tested yet: what the specialist checks first. */
  toCheck: number;
}

export function planProgress(items: PlanItemState[]): PlanProgress {
  const p: PlanProgress = { total: items.length, homeDone: 0, homeNotDone: 0, homeOpen: 0, mastered: 0, notYet: 0, toCheck: 0 };
  for (const i of items) {
    if (i.homeStatus === 'done') p.homeDone++;
    else if (i.homeStatus === 'not_done') p.homeNotDone++;
    else p.homeOpen++;
    if (i.checkResult === 'mastered') p.mastered++;
    else if (i.checkResult === 'not_yet') p.notYet++;
    if (i.homeStatus === 'done' && i.checkResult === null) p.toCheck++;
  }
  return p;
}

/** Accepts the body values of the two follow-up calls; `undefined` means the value is not valid. */
export function parseHomeStatus(v: unknown): HomeStatus | null | undefined {
  return v === null || v === 'done' || v === 'not_done' ? (v as HomeStatus | null) : undefined;
}
export function parseCheckResult(v: unknown): CheckResult | null | undefined {
  return v === null || v === 'mastered' || v === 'not_yet' ? (v as CheckResult | null) : undefined;
}

/**
 * What a specialist's re-test does to the assessment item behind a plan activity.
 * `mastered` marks it mastered (it leaves the errors list); clearing or "not yet" removes a mastery
 * only when this plan set it, so a mastery confirmed through another plan is never undone here.
 */
export function masteryChange(
  next: CheckResult | null,
  item: { masteredPlanId: string | null },
  planId: string,
): 'set' | 'clear' | 'keep' {
  if (next === 'mastered') return item.masteredPlanId === null ? 'set' : 'keep';
  return item.masteredPlanId === planId ? 'clear' : 'keep';
}
