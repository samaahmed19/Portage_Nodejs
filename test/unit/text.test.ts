import { test } from 'node:test';
import assert from 'node:assert/strict';
import { childUsername, usernameBase, isValidUsername, generatePassword, randomLetters } from '../../src/common/text/username';
import { transliterateWord, nameWords } from '../../src/common/text/transliterate';
import { normalizePhone, classifyIdentifier, normalizeContact, isValidEmail } from '../../src/common/text/contacts';
import { uuidv7, isUuid } from '../../src/common/text/ids';

test('known Arabic first names use their usual spelling', () => {
  assert.equal(transliterateWord('أحمد'), 'ahmed');
  assert.equal(transliterateWord('مُحَمَّد'), 'mohamed');
  assert.equal(usernameBase('عبد الرحمن علي'), 'abdalrhmn');
});

test('username = first name + 3 random letters, lower-case and valid', () => {
  let i = 0;
  const fixed = (max: number) => (i++ * 7) % max;
  const u = childUsername('أحمد علي', null, fixed);
  assert.match(u, /^ahmed[a-z]{3}$/);
  assert.ok(isValidUsername(u));
  for (let n = 0; n < 200; n++) {
    const name = ['يوسف', 'Malak Hassan', 'ءء', 'جنى', '٣ ب', 'Ziad'][n % 6];
    const v = childUsername(name);
    assert.ok(isValidUsername(v), v);
    assert.equal(v, v.toLowerCase());
  }
});

test('English name typed by the specialist wins over transliteration', () => {
  assert.equal(usernameBase('يوسف محمد', 'Youssef Mohamed'), 'youssef');
});

test('names with nothing usable fall back to "child"', () => {
  assert.equal(usernameBase('ءء'), 'child');
});

test('"abd X" is one word', () => {
  assert.deepEqual(nameWords('عبد الله محمد'), ['عبدالله', 'محمد']);
});

test('random suffix uses only readable letters', () => {
  assert.match(randomLetters(50), /^[a-km-np-z]{50}$/);
});

test('generated passwords use lower-case letters and digits only', () => {
  for (let n = 0; n < 50; n++) {
    const p = generatePassword();
    assert.equal(p.length, 10);
    assert.match(p, /^[a-km-np-z2-9]+$/);
    assert.match(p, /[a-z]/);
    assert.match(p, /[2-9]/);
  }
});

test('Egyptian phones normalise to one form', () => {
  const expected = '+201001234567';
  for (const v of ['01001234567', '0100 123 4567', '+20 100 123 4567', '00201001234567', '٠١٠٠١٢٣٤٥٦٧', '201001234567']) {
    assert.equal(normalizePhone(v), expected, v);
  }
});

test('sign-in identifier classification', () => {
  assert.deepEqual(classifyIdentifier(' Mom@Mail.com '), { kind: 'email', value: 'mom@mail.com' });
  assert.deepEqual(classifyIdentifier('0100 123 4567'), { kind: 'phone', value: '+201001234567' });
  assert.deepEqual(classifyIdentifier('AhmedXQZ'), { kind: 'username', value: 'ahmedxqz' });
  assert.deepEqual(classifyIdentifier('dr-sara'), { kind: 'username', value: 'dr-sara' });
});

test('contacts normalise by kind', () => {
  assert.equal(normalizeContact('whatsapp', '0100-123-4567'), '+201001234567');
  assert.equal(normalizeContact('facebook', '  FB.com/Mom '), 'fb.com/mom');
  assert.ok(isValidEmail('a@b.co'));
  assert.ok(!isValidEmail('a@b'));
});

test('uuidv7 is valid and time-ordered', () => {
  const a = uuidv7(1_700_000_000_000);
  const b = uuidv7(1_700_000_000_001);
  assert.ok(isUuid(a) && isUuid(b));
  assert.equal(a[14], '7');
  assert.ok(a < b);
});
