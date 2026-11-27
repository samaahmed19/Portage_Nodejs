/** Contact and sign-in identifier normalisation (pure, shared by services and tests). */

export const CONTACT_KINDS = ['phone', 'email', 'whatsapp', 'facebook', 'instagram', 'telegram', 'website', 'other'] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

/** Only these kinds can become sign-in identifiers. */
export const LOGIN_KINDS: readonly ContactKind[] = ['phone', 'email'];

const EASTERN_DIGITS = /[٠-٩۰-۹]/g;

export function toLatinDigits(input: string): string {
  return input.replace(EASTERN_DIGITS, (d) => {
    const code = d.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/**
 * Phone → E.164-like form. Arabic-Indic digits to ASCII, separators dropped,
 * leading 00 → +, and a national number starting with 0 gets the default
 * country code (Egypt, +20) so "0100 123 4567" and "+20 100 123 4567" match.
 */
export function normalizePhone(input: string, defaultCountryCode = '20'): string {
  let v = toLatinDigits(input).trim().replace(/[\s\-().]/g, '');
  if (v.startsWith('00')) v = '+' + v.slice(2);
  if (v.startsWith('+')) return '+' + v.slice(1).replace(/\D/g, '');
  v = v.replace(/\D/g, '');
  if (v.startsWith('0')) return '+' + defaultCountryCode + v.slice(1);
  if (v.startsWith(defaultCountryCode) && v.length > 10) return '+' + v;
  return v;
}

export function isLikelyPhone(input: string): boolean {
  const digits = normalizePhone(input).replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.trim());
}

/** The value stored in user_contacts.normalized for search and uniqueness. */
export function normalizeContact(kind: ContactKind, value: string): string {
  switch (kind) {
    case 'phone':
    case 'whatsapp':
      return normalizePhone(value);
    case 'email':
      return normalizeEmail(value);
    default:
      return value.trim().toLowerCase();
  }
}

export type IdentifierKind = 'email' | 'phone' | 'username';

/** What a person typed in the sign-in box: an email, a phone number, or a username. */
export function classifyIdentifier(input: string): { kind: IdentifierKind; value: string } {
  const raw = toLatinDigits(input).trim();
  if (raw.includes('@')) return { kind: 'email', value: normalizeEmail(raw) };
  if (/^[+0-9\s\-().]+$/.test(raw) && raw.replace(/\D/g, '').length >= 8) {
    return { kind: 'phone', value: normalizePhone(raw) };
  }
  return { kind: 'username', value: raw.toLowerCase() };
}
