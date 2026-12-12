import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_TYPES,
  LANGUAGE_GAME_ITEMS,
  PICTURE_KEYS,
  buildPrompt,
  checkAttempt,
  cleanNote,
  gameSchema,
  gameTypesFor,
  validateGame,
} from '../../src/common/portage/language-games';
import { fakeGame } from '../../src/common/portage/language-games-fake';

test('only language items from three to six years get games; personal items never do', () => {
  assert.deepEqual(gameTypesFor({ domainId: 'language', itemNo: 66, ageFromMonths: 36 }), ['sequence']);
  assert.deepEqual(gameTypesFor({ domainId: 'language', itemNo: 66, ageFromMonths: 24 }), []);
  assert.deepEqual(gameTypesFor({ domainId: 'language', itemNo: 66, ageFromMonths: 72 }), []);
  assert.deepEqual(gameTypesFor({ domainId: 'motor', itemNo: 66, ageFromMonths: 48 }), []);
  for (const n of [58, 83, 84]) assert.deepEqual(gameTypesFor({ domainId: 'language', itemNo: n, ageFromMonths: 48 }), []);
  for (const types of Object.values(LANGUAGE_GAME_ITEMS)) for (const t of types) assert.ok(GAME_TYPES.includes(t));
});

test('every schema is closed and pictures are limited to the library', () => {
  for (const t of GAME_TYPES) {
    const s = gameSchema(t) as { additionalProperties: boolean; required: string[] };
    assert.equal(s.additionalProperties, false);
    assert.ok(s.required.includes('title'));
    assert.ok(JSON.stringify(s).includes(`"enum":["${PICTURE_KEYS[0]}"`) || t === 'yes_no');
  }
});

test('the fake provider answers a valid game of every type', () => {
  for (const t of GAME_TYPES) {
    const g = fakeGame({ system: '', user: '', schema: {}, maxTokens: 1, hint: { gameType: t } }).data;
    assert.deepEqual(validateGame(t, g), [], t);
  }
});

test('the checks catch a wrong answer index, an unknown picture, blocked words and phone numbers', () => {
  const g = fakeGame({ system: '', user: '', schema: {}, maxTokens: 1, hint: { gameType: 'picture_choice' } }).data as any;
  g.rounds[0].answer = 7;
  g.rounds[1].options[0].picture = 'dragon';
  g.rounds[2].prompt = 'فين السكين؟';
  g.intro = 'كلمي 01012345678';
  const paths = validateGame('picture_choice', g).map((p) => p.path);
  assert.ok(paths.includes('rounds[0].answer'));
  assert.ok(paths.includes('rounds[1].options[0].picture'));
  assert.ok(paths.includes('rounds[2].prompt'));
  assert.ok(paths.includes('intro'));
});

test('the prompt carries the item and the age, never a name, and the note is cleaned', () => {
  const { system, user } = buildPrompt({ type: 'say_it', itemNo: 94, itemText: 'يستخدم كلمتي أمس وغداً', ageMonths: 50, note: cleanNote('اتصلي 01012345678 أو a@b.com واستخدمي حيوانات') });
  assert.match(user, /item 94/);
  assert.match(user, /4 years 2 months/);
  assert.doesNotMatch(user, /0101/);
  assert.doesNotMatch(user, /a@b\.com/);
  assert.match(system, /Egyptian Arabic/);
});

test('a play is counts only, within limits', () => {
  assert.equal(checkAttempt({ total: 4, correct: 3, durationSec: 60 }), true);
  assert.equal(checkAttempt({ total: 4, correct: 5, durationSec: 60 }), false);
  assert.equal(checkAttempt({ total: 0, correct: 0, durationSec: 60 }), false);
});
