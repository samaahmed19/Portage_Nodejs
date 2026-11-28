import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CYCLE_WEEKS, attendanceRate, checkStart, cleanLayout, cycleSessions, cycleState, isoDay, nextDueOn, parseSessionStatus } from '../../src/common/portage/cycle-rules';

const completed = new Date('2026-01-01T09:30:00Z');

test('a cycle is 8 weekly sessions; the 8th falls on the day the next assessment is due', () => {
  const first = new Date('2026-01-08T09:30:00Z');
  const s = cycleSessions(first);
  assert.equal(s.length, CYCLE_WEEKS);
  assert.equal(s[7].toISOString(), '2026-02-26T09:30:00.000Z');
  assert.equal(isoDay(nextDueOn(completed)), '2026-02-26');
});

test('cycle state: week number, days left, due in the last week, overdue after', () => {
  assert.deepEqual(cycleState(completed, new Date('2026-01-01T20:00:00Z')), {
    week: 1, weeks: 8, startedOn: '2026-01-01', dueOn: '2026-02-26', daysLeft: 56, status: 'running',
  });
  const w5 = cycleState(completed, new Date('2026-02-01T00:00:00Z'));
  assert.equal(w5.week, 5);
  assert.equal(w5.status, 'running');
  assert.equal(cycleState(completed, new Date('2026-02-20T00:00:00Z')).status, 'due');
  const late = cycleState(completed, new Date('2026-03-01T00:00:00Z'));
  assert.equal(late.status, 'overdue');
  assert.equal(late.daysLeft, -3);
  assert.equal(late.week, 9);
});

test('start lock: age from 2 to 36 months', () => {
  const base = { maxMonths: 36, lastCompletedAt: null, today: new Date(), override: false, canOverride: false };
  assert.equal(checkStart({ ...base, ageMonths: 1 }).ok, false);
  assert.deepEqual(checkStart({ ...base, ageMonths: 1 }), { ok: false, code: 'CHILD_TOO_YOUNG', minMonths: 2, maxMonths: 36 });
  assert.equal((checkStart({ ...base, ageMonths: 37 }) as { code: string }).code, 'CHILD_TOO_OLD');
  assert.deepEqual(checkStart({ ...base, ageMonths: 2 }), { ok: true, early: false });
  assert.deepEqual(checkStart({ ...base, ageMonths: 36 }), { ok: true, early: false });
});

test('start lock: the next assessment opens one week before the due day; an admin may start earlier', () => {
  const base = { ageMonths: 12, maxMonths: 36, lastCompletedAt: completed, override: false, canOverride: false };
  assert.deepEqual(checkStart({ ...base, today: new Date('2026-01-20T00:00:00Z') }), { ok: false, code: 'ASSESSMENT_NOT_DUE', dueOn: '2026-02-26', daysLeft: 37 });
  assert.deepEqual(checkStart({ ...base, today: new Date('2026-02-19T00:00:00Z') }), { ok: true, early: false });
  assert.deepEqual(checkStart({ ...base, today: new Date('2026-04-01T00:00:00Z') }), { ok: true, early: false });
  assert.equal(checkStart({ ...base, today: new Date('2026-01-20T00:00:00Z'), override: true }).ok, false);
  assert.deepEqual(checkStart({ ...base, today: new Date('2026-01-20T00:00:00Z'), override: true, canOverride: true }), { ok: true, early: true });
});

test('attendance rate, session status and dashboard layout cleaning', () => {
  assert.equal(attendanceRate(0, 0), null);
  assert.equal(attendanceRate(3, 1), 75);
  assert.equal(parseSessionStatus('missed'), 'missed');
  assert.equal(parseSessionStatus('late'), undefined);
  const l = cleanLayout({ order: ['week', 'nope', 'kpis', 'week'], hidden: ['domains', 'x'] });
  assert.deepEqual(l.order.slice(0, 2), ['week', 'kpis']);
  assert.equal(l.order.length, 9);
  assert.deepEqual(l.hidden, ['domains']);
  assert.equal(cleanLayout({}).order[0], 'kpis');
});
