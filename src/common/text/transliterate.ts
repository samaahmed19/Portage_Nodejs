/**
 * Arabic → Latin transliteration used ONLY to build readable usernames
 * (e.g. "أحمد علي" → "ahmed"). It is deliberately simple and predictable;
 * it is not a linguistic romanisation.
 */

const LETTERS: Record<string, string> = {
  'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'a', 'ٱ': 'a',
  'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh',
  'د': 'd', 'ذ': 'z', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
  'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh',
  'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
  'ه': 'h', 'ة': 'a', 'و': 'o', 'ي': 'y', 'ى': 'a', 'ئ': 'e',
  'ؤ': 'o', 'ء': '', 'ﻻ': 'la', 'پ': 'p', 'چ': 'ch', 'ڤ': 'v', 'گ': 'g',
};

/** Common first names whose usual Latin spelling differs from letter-by-letter output. */
const KNOWN_NAMES: Record<string, string> = {
  'محمد': 'mohamed', 'أحمد': 'ahmed', 'احمد': 'ahmed', 'محمود': 'mahmoud', 'مصطفى': 'mostafa',
  'علي': 'ali', 'عمر': 'omar', 'يوسف': 'youssef', 'ياسين': 'yassin',
  'مريم': 'mariam', 'فاطمة': 'fatma', 'نور': 'nour', 'سارة': 'sara', 'ساره': 'sara',
  'خالد': 'khaled', 'حسن': 'hassan', 'حسين': 'hussein', 'إبراهيم': 'ibrahim', 'ابراهيم': 'ibrahim',
  'عبدالله': 'abdallah', 'عبد الله': 'abdallah', 'آدم': 'adam', 'ادم': 'adam', 'زياد': 'ziad',
  'سلمى': 'salma', 'ملك': 'malak', 'جنى': 'jana', 'جنة': 'janna', 'حمزة': 'hamza',
  'كريم': 'karim', 'مالك': 'malek', 'تميم': 'tamim', 'لينا': 'lina', 'رقية': 'rokaya',
};

// Tashkeel (harakat), tatweel and other marks that never map to a letter.
const MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

export function stripArabicMarks(input: string): string {
  return input.replace(MARKS, '');
}

/** Transliterates one word; Latin letters and digits pass through lower-cased. */
export function transliterateWord(word: string): string {
  const clean = stripArabicMarks(word.trim());
  const known = KNOWN_NAMES[clean];
  if (known) return known;
  let out = '';
  for (const ch of clean) {
    if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch.toLowerCase();
    } else if (ch in LETTERS) {
      out += LETTERS[ch];
    } else if (/[٠-٩]/.test(ch)) {
      out += String(ch.charCodeAt(0) - 0x0660);
    }
    // anything else (spaces, punctuation, emoji) is dropped
  }
  return out;
}

/** Splits a full name into words (handles "عبد X" as one word). */
export function nameWords(fullName: string): string[] {
  const words = stripArabicMarks(fullName).trim().split(/\s+/).filter(Boolean);
  const merged: string[] = [];
  for (let i = 0; i < words.length; i++) {
    if ((words[i] === 'عبد' || words[i].toLowerCase() === 'abd') && i + 1 < words.length) {
      merged.push(words[i] + words[i + 1]);
      i++;
    } else {
      merged.push(words[i]);
    }
  }
  return merged;
}
