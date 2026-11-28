import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FailedItem,
  PLAN_MAX_ITEMS,
  checkPlanSelection,
  masteryChange,
  parseCheckResult,
  parseHomeStatus,
  planProgress,
} from '../../src/common/portage/plan-rules';

const failed: FailedItem[] = [
  { id: 'a1', domainId: 'social', domainOrder: 1, position: 7 },
  { id: 'a2', domainId: 'social', domainOrder: 1, position: 3 },
  { id: 'b1', domainId: 'language', domainOrder: 2, position: 12 },
  { id: 'c1', domainId: 'motor', domainOrder: 5, position: 1 },
];

test('two activities from one domain and one from another, ordered by domain then position', () => {
  const r = checkPlanSelection(['b1', 'a1', 'a2'], failed);
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.deepEqual(r.items.map((i) => i.id), ['a2', 'a1', 'b1']);
    assert.deepEqual(r.domains, ['social', 'language']);
  }
});

test('duplicates are ignored and ids are case-insensitive', () => {
  const r = checkPlanSelection(['A1', 'a1', 'a1'], failed);
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.items.length, 1);
});

test('empty selection is refused', () => {
  assert.deepEqual(checkPlanSelection([], failed), { ok: false, reason: 'empty' });
});

test('an activity the child did not fail is refused, with its id', () => {
  assert.deepEqual(checkPlanSelection(['a1', 'zz'], failed), { ok: false, reason: 'not_failed', ids: ['zz'] });
});

test('more than the maximum is refused', () => {
  const many = Array.from({ length: PLAN_MAX_ITEMS + 1 }, (_, i) => ({ id: `x${i}`, domainId: 'motor', domainOrder: 5, position: i + 1 }));
  assert.deepEqual(checkPlanSelection(many.map((m) => m.id), many), { ok: false, reason: 'too_many' });
});

test('any number of domains is allowed (the week is flexible)', () => {
  const r = checkPlanSelection(['a1', 'b1', 'c1'], failed);
  assert.equal(r.ok, true);
  if (r.ok) assert.deepEqual(r.domains, ['social', 'language', 'motor']);
});

// ------------------------------------------------------------ Feature 4: following the plan

test('plan progress counts home marks, re-test results and what is left to check', () => {
  const p = planProgress([
    { homeStatus: 'done', checkResult: null },
    { homeStatus: 'done', checkResult: 'mastered' },
    { homeStatus: 'not_done', checkResult: 'not_yet' },
    { homeStatus: null, checkResult: null },
  ]);
  assert.deepEqual(p, { total: 4, homeDone: 2, homeNotDone: 1, homeOpen: 1, mastered: 1, notYet: 1, toCheck: 1 });
});

test('home status and check result accept only their values or null', () => {
  assert.equal(parseHomeStatus('done'), 'done');
  assert.equal(parseHomeStatus(null), null);
  assert.equal(parseHomeStatus('mastered'), undefined);
  assert.equal(parseHomeStatus(undefined), undefined);
  assert.equal(parseCheckResult('not_yet'), 'not_yet');
  assert.equal(parseCheckResult(null), null);
  assert.equal(parseCheckResult('done'), undefined);
});

test('mastered sets the mastery once; clearing only undoes a mastery made by the same plan', () => {
  assert.equal(masteryChange('mastered', { masteredPlanId: null }, 'p1'), 'set');
  assert.equal(masteryChange('mastered', { masteredPlanId: 'p0' }, 'p1'), 'keep');
  assert.equal(masteryChange('not_yet', { masteredPlanId: 'p1' }, 'p1'), 'clear');
  assert.equal(masteryChange(null, { masteredPlanId: 'p1' }, 'p1'), 'clear');
  assert.equal(masteryChange(null, { masteredPlanId: 'p0' }, 'p1'), 'keep');
  assert.equal(masteryChange('not_yet', { masteredPlanId: null }, 'p1'), 'keep');
});
