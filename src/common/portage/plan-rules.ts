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
