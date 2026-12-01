/**
 * The Portage assessment rule used by the centers (pure, unit-tested):
 *  - inside ONE domain, activities are tested in order;
 *  - the domain stops as soon as the child fails `stopAfter` (10) activities IN A ROW;
 *  - total failures can be higher (15, 20...): only the consecutive run stops the domain;
 *  - every domain is evaluated on its own.
 */

export type Result = 'pass' | 'fail' | null;

export interface DomainEvaluation {
  answered: number;
  passed: number;
  failed: number;
  /** Failures in a row at the end of the answered sequence (or at the stop point). */
  consecutiveFails: number;
  /** 0-based index of the failure that stopped the domain, or null. */
  stoppedAt: number | null;
  /** 0-based index of the next activity to test, or null when the domain is finished. */
  nextIndex: number | null;
  status: 'pending' | 'in_progress' | 'stopped' | 'completed';
}

/** `results` must be in test order; answers are contiguous (no gaps) by construction. */
export function evaluateDomain(results: Result[], stopAfter = 10): DomainEvaluation {
  let passed = 0;
  let failed = 0;
  let run = 0;
  let answered = 0;
  let stoppedAt: number | null = null;
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r === null) break;
    answered++;
    if (r === 'pass') {
      passed++;
      run = 0;
    } else {
      failed++;
      run++;
      if (run >= stopAfter) {
        stoppedAt = i;
        break;
      }
    }
  }
  const total = results.length;
  let status: DomainEvaluation['status'];
  if (stoppedAt !== null) status = 'stopped';
  else if (answered === 0) status = total === 0 ? 'completed' : 'pending';
  else if (answered >= total) status = 'completed';
  else status = 'in_progress';
  return {
    answered,
    passed,
    failed,
    consecutiveFails: run,
    stoppedAt,
    nextIndex: status === 'stopped' || status === 'completed' ? null : answered,
    status,
  };
}

export type AnswerCheck = 'ok' | 'out_of_order' | 'after_stop' | 'clear_not_last';

/**
 * May the activity at `index` be set to `value`?
 *  - a new answer goes to the next untested activity only (in order, no gaps);
 *  - an existing answer may be changed (the rule is re-evaluated, a stopped domain may reopen);
 *  - an answer may be cleared only if it is the last one given (undo);
 *  - nothing after the stop point can be answered.
 */
export function checkAnswer(results: Result[], index: number, value: Result, stopAfter = 10): AnswerCheck {
  const ev = evaluateDomain(results, stopAfter);
  const lastAnswered = ev.answered - 1;
  if (value === null) return index === lastAnswered ? 'ok' : 'clear_not_last';
  if (results[index] !== null && index <= lastAnswered) return 'ok';
  if (ev.stoppedAt !== null && index > ev.stoppedAt) return 'after_stop';
  return index === ev.answered ? 'ok' : 'out_of_order';
}

/**
 * Which catalog activities enter an assessment: those whose age stage starts at or before the
 * child's age, and before `maxMonths` (36 in Part 1: up to three years).
 */
export function includedByAge(ageFromMonths: number, childAgeMonths: number, maxMonths: number): boolean {
  return ageFromMonths <= childAgeMonths && ageFromMonths < maxMonths;
}

/**
 * Phase 8: the age stage that can be skipped in a domain: the run of activities that share the age stage
 * of the next activity to test (`next`), from that activity on. Only the stage being tested can be skipped,
 * so the official order is kept. The stage is the age label, or the starting month when there is no label.
 */
export function stageRange(items: { ageLabel: string | null; ageFromMonths: number; result: Result }[], next: number): { from: number; to: number } {
  const key = (i: number) => (items[i].ageLabel?.trim() || `m${items[i].ageFromMonths}`);
  const k = key(next);
  let to = next;
  while (to + 1 < items.length && key(to + 1) === k) to++;
  return { from: next, to };
}
