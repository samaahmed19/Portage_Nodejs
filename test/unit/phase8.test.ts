import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Result, evaluateDomain, stageRange } from '../../src/common/portage/assessment-rules';

const items = (labels: (string | null)[], results: Result[] = []) =>
  labels.map((l, i) => ({ ageLabel: l, ageFromMonths: i < 3 ? 0 : 12, result: results[i] ?? null }));

test('the skippable stage is the run sharing the next activity\'s age stage', () => {
  const list = items(['0-1', '0-1', '0-1', '1-2', '1-2', '2-3']);
  assert.deepEqual(stageRange(list, 0), { from: 0, to: 2 });
  assert.deepEqual(stageRange(list, 1), { from: 1, to: 2 });
  assert.deepEqual(stageRange(list, 3), { from: 3, to: 4 });
  assert.deepEqual(stageRange(list, 5), { from: 5, to: 5 });
});

test('without an age label the starting month is the stage', () => {
  const list = items([null, null, null, null, null]);
  assert.deepEqual(stageRange(list, 0), { from: 0, to: 2 });
  assert.deepEqual(stageRange(list, 3), { from: 3, to: 4 });
});

test('carried passes keep the order: the next activity is the first one not carried', () => {
  // A reassessment: items 1-2 passed before (carried), 3 failed before (null, re-tested), 4 passed before.
  const ev = evaluateDomain(['pass', 'pass', null, 'pass', null], 10);
  assert.equal(ev.nextIndex, 2);
  // Once 3 is answered, the carried pass at 4 is counted and the next is 5.
  const ev2 = evaluateDomain(['pass', 'pass', 'fail', 'pass', null], 10);
  assert.equal(ev2.nextIndex, 4);
  assert.equal(ev2.consecutiveFails, 0);
});
