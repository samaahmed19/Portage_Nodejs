/**
 * Phase 9b: "how to practise" guides for every Portage activity from birth to three years (all six domains), written by
 * generative AI once per activity and approved by each center before any family sees them. Pure rules only (no I/O),
 * unit tested in test/unit/activity-guides.test.ts.
 *
 * A guide explains how a parent practises the book's activity at home. It does not change the activity, add a
 * clinical rule, diagnose, or decide that a skill is acquired.
 */

export const GUIDE_MAX_MONTHS = 36;
export const GUIDE_PROMPT_VERSION = 'guides-v1';

/** Activities from birth to three years get a guide (the assessment's Part 1). */
export function guideEligible(ageFromMonths: number): boolean {
  return ageFromMonths >= 0 && ageFromMonths < GUIDE_MAX_MONTHS;
}

export interface GuideContent {
  goal: string;
  materials: string[];
  steps: string[];
  easier: string;
  harder: string;
  successSign: string;
  safety: string;
  summary: string;
}

const s = (description: string) => ({ type: 'string', description });
const list = (description: string) => ({ type: 'array', items: { type: 'string' }, description });

/** Structured output schema (closed object). */
export const GUIDE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['goal', 'materials', 'steps', 'easier', 'harder', 'successSign', 'safety', 'summary'],
  properties: {
    goal: s('What the child learns, one sentence'),
    materials: list('0 to 5 everyday things found at home (none = empty list)'),
    steps: list('3 to 6 short steps the parent follows, in order'),
    easier: s('How to make it easier if the child struggles'),
    harder: s('How to make it a little harder once the child succeeds'),
    successSign: s('What the parent sees when the child can do it, matching the book wording'),
    safety: s('One safety reminder for this activity (supervision, small objects, water...)'),
    summary: s('The whole guide in at most 25 words, for the weekly plan'),
  },
};

export const GUIDE_LIMITS = { steps: [3, 6], materials: [0, 5], text: 220, summary: 200 } as const;

const BLOCKED = ['جرعة', 'تشخيص', 'علاج دوائي', 'اضرب', 'عاقب', 'عقاب'];
const PHONE_LIKE = /[0-9٠-٩]{6,}/;
const LINK_LIKE = /(https?:\/\/|www\.)/i;

export interface GuideProblem {
  path: string;
  problem: string;
}

/** Checks a guide (from the AI or edited by staff). [] = valid. */
export function validateGuide(content: unknown): GuideProblem[] {
  const p: GuideProblem[] = [];
  const c = (content ?? {}) as Record<string, unknown>;
  const text = (k: string, max: number = GUIDE_LIMITS.text) => {
    const v = c[k];
    if (typeof v !== 'string' || v.trim().length === 0) p.push({ path: k, problem: 'missing' });
    else if (v.length > max) p.push({ path: k, problem: 'too long' });
  };
  const arr = (k: string, [lo, hi]: readonly [number, number]) => {
    const v = c[k];
    if (!Array.isArray(v) || v.length < lo || v.length > hi || v.some((x) => typeof x !== 'string' || x.trim().length === 0 || x.length > GUIDE_LIMITS.text)) {
      p.push({ path: k, problem: `needs ${lo} to ${hi} short lines` });
    }
  };
  text('goal');
  arr('materials', GUIDE_LIMITS.materials);
  arr('steps', GUIDE_LIMITS.steps);
  text('easier');
  text('harder');
  text('successSign');
  text('safety');
  text('summary', GUIDE_LIMITS.summary);
  const all: [string, string][] = [];
  for (const [k, v] of Object.entries(c)) {
    if (typeof v === 'string') all.push([k, v]);
    else if (Array.isArray(v)) v.forEach((x, i) => typeof x === 'string' && all.push([`${k}[${i}]`, x]));
  }
  for (const [path, t] of all) {
    if (PHONE_LIKE.test(t)) p.push({ path, problem: 'looks like a phone number' });
    if (LINK_LIKE.test(t)) p.push({ path, problem: 'contains a link' });
    if (BLOCKED.some((b) => t.includes(b))) p.push({ path, problem: 'medical or harsh wording' });
  }
  const extra = Object.keys(c).filter((k) => !(k in (GUIDE_SCHEMA.properties as object)));
  for (const k of extra) p.push({ path: k, problem: 'unknown field' });
  return p;
}

export interface GuidePromptInput {
  domainNameAr: string;
  domainNameEn: string;
  itemNo: number;
  ageLabel: string | null;
  ageFromMonths: number;
  ageToMonths: number;
  textAr: string;
  bookNote: string | null;
}

/** System and user messages for one activity. No child data at all: the guide is shared by every child. */
export function buildGuidePrompt(x: GuidePromptInput): { system: string; user: string } {
  const system = [
    'You write home-practice guides for parents of young children with Down syndrome who follow the Portage programme (birth to three years).',
    'Write in simple Egyptian Arabic, warm and practical, as a specialist explains to a mother. Short sentences.',
    'Use only everyday things found in an Egyptian home. Practise through play and daily routines, a few minutes at a time, with praise.',
    'Stay exactly on the Portage activity given; do not add other goals. Never give medical, drug, diet or diagnostic advice, and never suggest punishment.',
    'Keep the child safe: adult supervision, no small objects in the mouth, no hot or sharp things, careful with water and heights; account for low muscle tone where relevant (support the head and trunk for infants).',
    'Answer only with JSON that matches the schema.',
  ].join('\n');
  const age = x.ageLabel?.trim() || `${x.ageFromMonths} to ${x.ageToMonths} months`;
  const user = [
    `Domain: ${x.domainNameAr} (${x.domainNameEn})`,
    `Portage item ${x.itemNo}, age stage: ${age}`,
    `Activity: ${x.textAr}`,
    x.bookNote?.trim() ? `Note in the book: ${x.bookNote.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return { system, user };
}

/** The guide's key in the book: domain, number and the exact activity text (a re-import keeps guides that still match). */
export function guideKey(domainId: string, itemNo: number, textAr: string): string {
  return `${domainId}:${itemNo}:${textAr.trim().replace(/\s+/g, ' ')}`;
}

/** The SQL form of guideKey(): domain, number and the activity text with spaces collapsed. */
export const GUIDE_KEY_SQL = (d: string, n: string, t: string) => `(${d} || ':' || ${n} || ':' || btrim(regexp_replace(${t}, '\\s+', ' ', 'g')))`;

/** Fixed, valid guide for development and tests (AI_PROVIDER=fake). */
export function fakeGuide(textAr: string): GuideContent {
  return {
    goal: `يتعلم الطفل: ${textAr.slice(0, 80)}`,
    materials: ['لعبة يحبها الطفل'],
    steps: ['اقعدي قدام طفلك في مكان هادي.', 'وريه النشاط بنفسك ببطء.', 'ساعديه يعمله معاكي.', 'امدحيه وكرري مرتين أو تلاتة.'],
    easier: 'ساعديه بإيدك أكتر وقصّري الوقت.',
    harder: 'قللي مساعدتك شوية بشوية.',
    successSign: 'يعمل النشاط لوحده أكتر من مرة.',
    safety: 'خليكي جنبه طول الوقت.',
    summary: 'العبي النشاط مع طفلك كل يوم دقايق قليلة وامدحيه.',
  };
}
