/**
 * Turning a table (CSV / Excel / text from a PDF) into Portage activities. Pure functions: unit-tested.
 *
 * Expected columns (Arabic or English headers, any order):
 *   المجال / domain · الرقم / number · العمر / age · المهارة / السلوك / activity · ملاحظات / notes
 *   optional: age_from_months, age_to_months, text_en
 * The age is usually written only on the first row of each stage ("صفر - 1"); the rows below inherit it.
 */
import { toLatinDigits } from '../text/contacts';
import { stripArabicMarks } from '../text/transliterate';

export const DOMAIN_IDS = ['infant', 'social', 'language', 'self_help', 'cognitive', 'motor'] as const;
export type DomainId = (typeof DOMAIN_IDS)[number];

/** Default age range of the infant-stimulation section when the source gives none (birth to 4 months). */
export const INFANT_DEFAULT = { from: 0, to: 4 };

export function normalizeArabic(s: string): string {
  return stripArabicMarks(toLatinDigits(s))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[‏‎]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const DOMAIN_ALIASES: Record<DomainId, string[]> = {
  infant: ['نمو الرضيع', 'تنشيط الرضيع', 'استثارة الرضيع', 'الرضيع', 'infant', 'infant stimulation', 'infant development'],
  social: ['التنشئه الاجتماعيه', 'التنشئة الاجتماعية', 'اجتماعي', 'الاجتماعي', 'social', 'socialization', 'socialisation'],
  language: ['النمو اللغوي', 'اللغه', 'اللغة', 'لغوي', 'language'],
  self_help: ['مساعده الذات', 'مساعدة الذات', 'العنايه بالذات', 'self help', 'self-help', 'self_help'],
  cognitive: ['النمو المعرفي', 'المعرفي', 'معرفي', 'الادراك', 'cognitive', 'cognition'],
  motor: ['النمو الحركي', 'الحركي', 'حركي', 'motor'],
};

export function matchDomain(raw: string): DomainId | null {
  const v = normalizeArabic(raw);
  if (!v) return null;
  if ((DOMAIN_IDS as readonly string[]).includes(v)) return v as DomainId;
  for (const id of DOMAIN_IDS) {
    if (DOMAIN_ALIASES[id].some((a) => normalizeArabic(a) === v)) return id;
  }
  for (const id of DOMAIN_IDS) {
    if (DOMAIN_ALIASES[id].some((a) => normalizeArabic(a).length > 3 && v.includes(normalizeArabic(a)))) return id;
  }
  return null;
}

const NUMBER_WORDS: Record<string, number> = {
  صفر: 0, واحد: 1, اثنين: 2, اثنان: 2, ثلاث: 3, ثلاثه: 3, اربع: 4, اربعه: 4, خمس: 5, خمسه: 5, ست: 6, سته: 6,
};

/**
 * "صفر - 1" → 0–12 months; "1 - 2" → 12–24; "تحت ستة أسابيع" → 0–1; "ستة أسابيع فأكثر" → 1–4;
 * "12-24 months" / "6 شهور"; returns null when nothing can be read.
 */
export function parseAgeLabel(label: string | null | undefined): { from: number; to: number } | null {
  if (!label) return null;
  let v = normalizeArabic(label);
  if (!v) return null;
  for (const [w, n] of Object.entries(NUMBER_WORDS)) v = v.replace(new RegExp(`(^|\\s)${w}(?=\\s|$|-)`, 'g'), `$1${n}`);
  const weeks = /اسابيع|اسبوع|weeks?/.test(v);
  const months = /شهر|شهور|اشهر|months?/.test(v);
  const nums = (v.match(/\d+(\.\d+)?/g) ?? []).map(Number);

  if (weeks) {
    const w = nums[0] ?? 6;
    const m = Math.round(w / 4.345);
    if (/تحت|اقل|under|before|below/.test(v)) return { from: 0, to: Math.max(m, 1) };
    return { from: m, to: Math.max(4, m) };
  }
  if (nums.length >= 2) {
    const [a, b] = nums;
    return months ? { from: Math.round(a), to: Math.round(b) } : { from: Math.round(a * 12), to: Math.round(b * 12) };
  }
  if (nums.length === 1) {
    const a = nums[0];
    return months ? { from: Math.round(a), to: Math.round(a) } : { from: Math.round(a * 12), to: Math.round(a * 12 + 12) };
  }
  return null;
}

export interface ImportRow {
  /** 1-based line in the source (for error messages). */
  line: number;
  domainId: DomainId | null;
  domainRaw: string;
  itemNo: number | null;
  ageLabel: string | null;
  ageFromMonths: number | null;
  ageToMonths: number | null;
  textAr: string;
  textEn: string | null;
  notes: string | null;
  warnings: string[];
  errors: string[];
}

type Col = 'domain' | 'number' | 'age' | 'text' | 'notes' | 'from' | 'to' | 'textEn';

const HEADER_ALIASES: Record<Col, string[]> = {
  domain: ['المجال', 'مجال', 'domain', 'domain_id', 'area'],
  number: ['الرقم', 'رقم', 'م', 'number', 'no', 'item', 'item_no', '#'],
  age: ['العمر', 'العمر (كما هو مذكور في الملف)', 'السن', 'age', 'age_label', 'age band'],
  text: ['المهاره / السلوك', 'المهارة / السلوك', 'المهاره', 'المهارة', 'السلوك', 'النشاط', 'activity', 'skill', 'text', 'text_ar', 'behavior', 'behaviour'],
  notes: ['ملاحظات', 'ملاحظه', 'notes', 'note'],
  from: ['age_from_months', 'من (شهر)', 'من شهر'],
  to: ['age_to_months', 'الي (شهر)', 'الى (شهر)', 'الى شهر'],
  textEn: ['text_en', 'english', 'activity_en'],
};

export function mapHeaders(header: string[]): Partial<Record<Col, number>> {
  const map: Partial<Record<Col, number>> = {};
  header.forEach((h, i) => {
    const v = normalizeArabic(h);
    for (const col of Object.keys(HEADER_ALIASES) as Col[]) {
      if (map[col] !== undefined) continue;
      if (HEADER_ALIASES[col].some((a) => normalizeArabic(a) === v)) {
        map[col] = i;
        return;
      }
    }
    // Looser match ("العمر (كما هو مذكور في الملف)" etc.)
    for (const col of ['age', 'text', 'domain', 'notes', 'number'] as Col[]) {
      if (map[col] !== undefined) continue;
      if (HEADER_ALIASES[col].some((a) => normalizeArabic(a).length > 2 && v.startsWith(normalizeArabic(a)))) {
        map[col] = i;
        return;
      }
    }
  });
  return map;
}

function intOrNull(v: string | undefined): number | null {
  if (v === undefined) return null;
  const n = Number.parseInt(toLatinDigits(v).replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Table (first row = headers) → activities, with age inherited inside each domain and per-row
 * warnings/errors. Never throws for bad rows: the admin sees and fixes them in the preview.
 */
export function rowsFromTable(table: string[][]): { rows: ImportRow[]; headerErrors: string[] } {
  if (!table.length) return { rows: [], headerErrors: ['empty'] };
  const cols = mapHeaders(table[0]);
  const headerErrors: string[] = [];
  if (cols.domain === undefined) headerErrors.push('missing_column:domain');
  if (cols.text === undefined) headerErrors.push('missing_column:activity');
  if (headerErrors.length) return { rows: [], headerErrors };

  const rows: ImportRow[] = [];
  const lastAge: Partial<Record<DomainId, { label: string; from: number; to: number }>> = {};
  const nextNo: Partial<Record<DomainId, number>> = {};
  const seenText = new Map<string, number>();
  const seenNo = new Set<string>();

  for (let i = 1; i < table.length; i++) {
    const r = table[i];
    const cell = (c: Col) => (cols[c] === undefined ? '' : (r[cols[c]!] ?? '').trim());
    const domainRaw = cell('domain');
    const textAr = cell('text');
    if (!domainRaw && !textAr) continue;

    const row: ImportRow = {
      line: i + 1, domainId: matchDomain(domainRaw), domainRaw, itemNo: intOrNull(cell('number')),
      ageLabel: null, ageFromMonths: null, ageToMonths: null, textAr, textEn: cell('textEn') || null,
      notes: cell('notes') || null, warnings: [], errors: [],
    };
    if (!row.domainId) row.errors.push('unknown_domain');
    if (!textAr) row.errors.push('missing_text');

    const d = row.domainId;
    if (d) {
      if (row.itemNo === null) {
        row.itemNo = nextNo[d] ?? 1;
        row.warnings.push('number_generated');
      }
      nextNo[d] = (row.itemNo ?? 0) + 1;

      const explicitFrom = intOrNull(cell('from'));
      const explicitTo = intOrNull(cell('to'));
      const label = cell('age');
      const parsed = explicitFrom !== null ? { from: explicitFrom, to: explicitTo ?? explicitFrom } : parseAgeLabel(label);
      if (parsed) {
        row.ageLabel = label || null;
        row.ageFromMonths = parsed.from;
        row.ageToMonths = Math.max(parsed.to, parsed.from);
        // A label that only narrows the infant section (e.g. "under six weeks") is not inherited by later rows.
        if (!(d === 'infant' && /اسابيع|weeks/.test(normalizeArabic(label)))) {
          lastAge[d] = { label: label || '', from: row.ageFromMonths, to: row.ageToMonths };
        }
      } else if (label) {
        row.errors.push('unreadable_age');
      } else if (lastAge[d]) {
        row.ageLabel = lastAge[d]!.label || null;
        row.ageFromMonths = lastAge[d]!.from;
        row.ageToMonths = lastAge[d]!.to;
      } else if (d === 'infant') {
        row.ageFromMonths = INFANT_DEFAULT.from;
        row.ageToMonths = INFANT_DEFAULT.to;
      } else {
        row.errors.push('missing_age');
      }

      const noKey = `${d}:${row.itemNo}`;
      if (seenNo.has(noKey)) row.errors.push('duplicate_number');
      seenNo.add(noKey);
      const textKey = `${d}:${normalizeArabic(textAr)}`;
      const firstLine = seenText.get(textKey);
      if (firstLine !== undefined && textAr) row.warnings.push(`same_text_as_line:${firstLine}`);
      else seenText.set(textKey, row.line);
    }
    if (row.notes) row.warnings.push('has_notes');
    rows.push(row);
  }
  return { rows, headerErrors };
}

/**
 * Lines of text taken from a PDF → a table, best effort. Domain headings switch the domain; a line
 * holding only an age stage ("صفر - 1") sets the age; other lines need an item number at their start
 * or end. The admin must review the preview: Arabic text extracted from PDFs is often out of order.
 */
export function tableFromPdfLines(lines: string[]): string[][] {
  const table: string[][] = [['المجال', 'الرقم', 'العمر', 'المهارة / السلوك']];
  let domain = '';
  let age = '';
  for (const raw of lines) {
    const line = toLatinDigits(raw).replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const asDomain = line.length < 40 ? matchDomain(line) : null;
    if (asDomain) {
      domain = asDomain;
      age = '';
      continue;
    }
    if (/^(صفر|\d+)\s*[-–]\s*\d+$/.test(line) || /^(تحت|اقل من)?\s*\S*\s*اسابيع/.test(normalizeArabic(line))) {
      age = line;
      continue;
    }
    const lead = line.match(/^(\d{1,3})[\s.\-)]+(.+)$/);
    const trail = line.match(/^(.+?)[\s.\-(]+(\d{1,3})$/);
    const m = lead ? { no: lead[1], text: lead[2] } : trail ? { no: trail[2], text: trail[1] } : null;
    if (!m || !domain) continue;
    table.push([domain, m.no, age, m.text.trim()]);
    age = '';
  }
  return table;
}
