import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FailedItem, PLAN_MAX_ITEMS, checkPlanSelection } from '../../src/common/portage/plan-rules';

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
