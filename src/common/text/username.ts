import { randomInt } from 'node:crypto';
import { nameWords, transliterateWord } from './transliterate';

/** Platform-wide username rule (mirrors the CHECK constraint in 0001_auth_foundation.sql). */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,39}$/;

const SUFFIX_LETTERS = 'abcdefghijkmnpqrstuvwxyz'; // no "l"/"o": easy to read aloud
const MAX_BASE_LENGTH = 16;

export function randomLetters(count: number, rnd: (max: number) => number = randomInt): string {
  let out = '';
  for (let i = 0; i < count; i++) out += SUFFIX_LETTERS[rnd(SUFFIX_LETTERS.length)];
  return out;
}

/**
 * The base of a child's username: the first name in Latin letters, lower-case.
 * `nameEn` (typed by the specialist) wins over the Arabic transliteration.
 */
export function usernameBase(fullName: string, nameEn?: string | null): string {
  const source = nameEn && /[a-z]/i.test(nameEn) ? nameEn : fullName;
  for (const word of nameWords(source)) {
    const latin = transliterateWord(word).replace(/[^a-z0-9]/g, '');
    if (latin.length >= 2) return latin.slice(0, MAX_BASE_LENGTH);
  }
  return 'child';
}

/** "Ahmed Ali" → "ahmedxqz": first name + 3 random letters, all lower-case. */
export function childUsername(fullName: string, nameEn?: string | null, rnd?: (max: number) => number): string {
  return usernameBase(fullName, nameEn) + randomLetters(3, rnd);
}

/** Normalises a username typed by a person (trim + lower-case). */
export function normalizeUsername(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidUsername(input: string): boolean {
  return USERNAME_PATTERN.test(input);
}

/**
 * A random password for accounts created or reset without one (shown once).
 * Phase 8: lower-case letters and digits only (easy to read aloud and type on a phone keyboard);
 * at least one of each, no look-alikes (l, o, 0, 1). 10 characters from 32 symbols ~ 50 bits.
 */
export function generatePassword(length = 10, rnd: (max: number) => number = randomInt): string {
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const all = lower + digits;
  const chars = [lower[rnd(lower.length)], digits[rnd(digits.length)]];
  while (chars.length < length) chars.push(all[rnd(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}
