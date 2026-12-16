/**
 * Feature 5: the assessment cycle (pure, unit-tested).
 * Agreed scenario: children from 2 months to 3 years. A child is assessed when entering the system and then
 * every two months. One session a week, so a cycle is 8 weeks = 8 sessions; the 8th session is the one where
 * the next assessment is due.
 */
export const CYCLE_WEEKS = 8;
export const MIN_AGE_MONTHS = 2;
const DAY = 24 * 60 * 60 * 1000;

/** Calendar day (UTC) of a timestamp, as a Date at 00:00 UTC. */
export function dayOf(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * DAY);
}

export function isoDay(d: Date): string {
  return dayOf(d).toISOString().slice(0, 10);
}

/** The weekly sessions of a cycle: session k (1-based) is k - 1 weeks after the first one, at the same time of day. */
export function cycleSessions(firstAt: Date, weeks = CYCLE_WEEKS): Date[] {
  return Array.from({ length: weeks }, (_, k) => addDays(firstAt, 7 * k));
}

/** The next assessment is due one cycle after the day the last one was completed. */
export function nextDueOn(lastCompletedAt: Date, weeks = CYCLE_WEEKS): Date {
  return addDays(dayOf(lastCompletedAt), 7 * weeks);
}

export interface CycleState {
  /** 1..weeks while the cycle runs; weeks + 1 and more once it is over (overdue). */
  week: number;
  weeks: number;
  startedOn: string;
  dueOn: string;
  daysLeft: number;
  /** due: the re-assessment can be done now (within the last week or later); overdue: past the due day. */
  status: 'running' | 'due' | 'overdue';
}

export function cycleState(lastCompletedAt: Date, today: Date, weeks = CYCLE_WEEKS): CycleState {
  const start = dayOf(lastCompletedAt);
  const due = nextDueOn(lastCompletedAt, weeks);
  const t = dayOf(today);
  const elapsed = Math.max(0, Math.floor((t.getTime() - start.getTime()) / DAY));
  const daysLeft = Math.round((due.getTime() - t.getTime()) / DAY);
  return {
    week: Math.floor(elapsed / 7) + 1,
    weeks,
    startedOn: isoDay(start),
    dueOn: isoDay(due),
    daysLeft,
    status: daysLeft < 0 ? 'overdue' : daysLeft <= 7 ? 'due' : 'running',
  };
}

export type StartCheck =
  | { ok: true; early: boolean }
  | { ok: false; code: 'CHILD_TOO_YOUNG' | 'CHILD_TOO_OLD'; minMonths: number; maxMonths: number }
  | { ok: false; code: 'ASSESSMENT_NOT_DUE'; dueOn: string; daysLeft: number };

/**
 * May a new assessment start today?
 * - Age: from MIN_AGE_MONTHS to maxMonths (Part 1 = 36).
 * - Cycle: the first assessment any time; later ones from one week before the due day (the 8th session).
 *   A center admin or the platform owner may start one earlier with a reason (`override`), which is audited.
 */
export function checkStart(input: {
  ageMonths: number;
  maxMonths: number;
  lastCompletedAt: Date | null;
  today: Date;
  override: boolean;
  canOverride: boolean;
  minMonths?: number;
  weeks?: number;
}): StartCheck {
  const min = input.minMonths ?? MIN_AGE_MONTHS;
  if (input.ageMonths < min) return { ok: false, code: 'CHILD_TOO_YOUNG', minMonths: min, maxMonths: input.maxMonths };
  if (input.ageMonths > input.maxMonths) return { ok: false, code: 'CHILD_TOO_OLD', minMonths: min, maxMonths: input.maxMonths };
  if (!input.lastCompletedAt) return { ok: true, early: false };
  const c = cycleState(input.lastCompletedAt, input.today, input.weeks);
  if (c.status !== 'running') return { ok: true, early: false };
  if (input.override && input.canOverride) return { ok: true, early: true };
  return { ok: false, code: 'ASSESSMENT_NOT_DUE', dueOn: c.dueOn, daysLeft: c.daysLeft };
}

/** Attendance: done / (done + missed); null when nothing was due yet. */
export function attendanceRate(done: number, missed: number): number | null {
  return done + missed === 0 ? null : Math.round((done * 100) / (done + missed));
}

export type SessionStatus = 'scheduled' | 'done' | 'missed' | 'cancelled';
export function parseSessionStatus(v: unknown): SessionStatus | undefined {
  return v === 'scheduled' || v === 'done' || v === 'missed' || v === 'cancelled' ? v : undefined;
}

/** Dashboard cards a user may order or hide; unknown keys in a saved layout are dropped. */
export const DASHBOARD_CARDS = [
  'kpis',
  'today',
  'week',
  'due',
  'retest',
  'attention',
  'sessionsTrend',
  'masteredTrend',
  'domains',
] as const;
export type DashboardCard = (typeof DASHBOARD_CARDS)[number];

export function cleanLayout(v: { order?: unknown; hidden?: unknown }): { order: DashboardCard[]; hidden: DashboardCard[] } {
  const keep = (x: unknown): DashboardCard[] =>
    Array.isArray(x) ? [...new Set(x.filter((k): k is DashboardCard => (DASHBOARD_CARDS as readonly string[]).includes(k as string)))] : [];
  const order = keep(v.order);
  return { order: [...order, ...DASHBOARD_CARDS.filter((k) => !order.includes(k))], hidden: keep(v.hidden) };
}

/**
 * WHY: this check used to read the clock (Date.now()) inside CyclesService, so it could not be tested.
 * The time is now a parameter. Done or missed may be recorded from the session's day on (12 hours of slack).
 */
export function markedTooEarly(status: SessionStatus | undefined, scheduledAt: Date, now: Date): boolean {
  return !!status && status !== 'scheduled' && status !== 'cancelled' && scheduledAt.getTime() > now.getTime() + 12 * 60 * 60 * 1000;
}
