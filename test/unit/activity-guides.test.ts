import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUIDE_SCHEMA, buildGuidePrompt, fakeGuide, guideEligible, guideKey, validateGuide } from '../../src/common/portage/activity-guides';
import { fakeGame } from '../../src/common/portage/language-games-fake';

test('guides cover birth to three years only', () => {
  assert.equal(guideEligible(0), true);
  assert.equal(guideEligible(35), true);
  assert.equal(guideEligible(36), false);
});

test('the fake guide is valid and the fake provider returns it for a guide request', () => {
  assert.deepEqual(validateGuide(fakeGuide('يمسك الكورة')), []);
  const r = fakeGame({ system: '', user: '', schema: GUIDE_SCHEMA, maxTokens: 1, hint: { guideText: 'يمسك الكورة' } });
  assert.deepEqual(validateGuide(r.data), []);
});

test('checks catch missing steps, medical wording, phone numbers and unknown fields', () => {
  const g = { ...fakeGuide('x'), steps: ['واحد'], safety: 'اديله جرعة صغيرة', summary: 'كلمي 01012345678', extra: 'x' };
  const paths = validateGuide(g).map((p) => p.path);
  assert.ok(paths.includes('steps'));
  assert.ok(paths.includes('safety'));
  assert.ok(paths.includes('summary'));
  assert.ok(paths.includes('extra'));
});

test('the prompt has the activity and its age, and no child data', () => {
  const { system, user } = buildGuidePrompt({ domainNameAr: 'النمو الحركي', domainNameEn: 'Motor', itemNo: 12, ageLabel: 'صفر - 1', ageFromMonths: 0, ageToMonths: 12, textAr: 'يرفع رأسه', bookNote: null });
  assert.match(user, /item 12/);
  assert.match(user, /صفر - 1/);
  assert.match(user, /يرفع رأسه/);
  assert.match(system, /Down syndrome/);
});

test('the key ignores extra spaces in the activity text', () => {
  assert.equal(guideKey('motor', 3, '  يرفع   رأسه '), 'motor:3:يرفع رأسه');
});
