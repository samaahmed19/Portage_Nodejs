/**
 * Phase 9: interactive language games made with generative AI, for the Portage language domain from three to six
 * years (book items 56-95 of the default book). Pure rules only (no I/O), unit tested in test/unit/language-games.test.ts.
 *
 * The AI writes words only: short sentences, a tiny story, questions. It does not decide clinical rules, which item a
 * child works on, or whether a skill is acquired. Every game is a draft until the child's specialist approves it, and
 * pictures come from a fixed library the app draws itself (no generated images).
 */

export type GameType = 'picture_choice' | 'story_questions' | 'sequence' | 'follow_steps' | 'say_it' | 'yes_no';
export const GAME_TYPES: GameType[] = ['picture_choice', 'story_questions', 'sequence', 'follow_steps', 'say_it', 'yes_no'];

/** The language domain items from three to six years in the default book, and the games that fit each one. */
export const LANGUAGE_GAME_ITEMS: Record<number, GameType[]> = {
  56: ['story_questions'],
  57: ['follow_steps'],
  59: ['story_questions', 'say_it'],
  60: ['say_it'],
  61: ['say_it'],
  62: ['picture_choice', 'say_it'],
  63: ['say_it'],
  64: ['say_it'],
  65: ['picture_choice'],
  66: ['sequence'],
  67: ['follow_steps'],
  68: ['picture_choice'],
  69: ['picture_choice'],
  70: ['say_it'],
  71: ['say_it'],
  72: ['picture_choice'],
  73: ['say_it'],
  74: ['say_it'],
  75: ['picture_choice'],
  76: ['picture_choice'],
  77: ['say_it'],
  78: ['picture_choice'],
  79: ['yes_no'],
  80: ['say_it'],
  81: ['say_it'],
  82: ['picture_choice'],
  85: ['picture_choice'],
  86: ['say_it'],
  87: ['say_it'],
  88: ['picture_choice', 'say_it'],
  89: ['say_it'],
  90: ['sequence', 'story_questions'],
  91: ['picture_choice'],
  92: ['picture_choice'],
  93: ['say_it', 'story_questions'],
  94: ['say_it'],
  95: ['say_it'],
};

/**
 * Items about the child's own name, address and phone (58, 83, 84) never go to the AI: they would need the
 * child's personal data. The family practises them with the plan's explanation only.
 */
export const PERSONAL_ITEMS = new Set([58, 83, 84]);

export const GAME_MIN_MONTHS = 36;
export const GAME_MAX_MONTHS = 72;

export interface EligibilityInput {
  domainId: string;
  itemNo: number;
  ageFromMonths: number;
}

/** The game types an activity of a weekly plan can get, or [] when it gets none. */
export function gameTypesFor(x: EligibilityInput): GameType[] {
  if (x.domainId !== 'language') return [];
  if (x.ageFromMonths < GAME_MIN_MONTHS || x.ageFromMonths >= GAME_MAX_MONTHS) return [];
  if (PERSONAL_ITEMS.has(x.itemNo)) return [];
  return LANGUAGE_GAME_ITEMS[x.itemNo] ?? [];
}

/**
 * The picture library: every picture a game may show. The app draws each key itself (lib/features/games/pictures.dart);
 * a key added here must be added there. The Arabic word is what the picture means in Egyptian Arabic.
 */
export const PICTURES: Record<string, string> = {
  dog: 'كلب', rabbit: 'أرنب', bird: 'عصفورة', fish: 'سمكة', bug: 'حشرة',
  car: 'عربية', bus: 'أتوبيس', train: 'قطر', plane: 'طيارة', bike: 'عجلة', boat: 'مركب',
  house: 'بيت', chair: 'كرسي', bed: 'سرير', bath: 'بانيو', door: 'باب', lamp: 'لمبة', tv: 'تليفزيون', phone: 'موبايل',
  key: 'مفتاح', umbrella: 'شمسية', shirt: 'هدوم', cup: 'كوباية', bread: 'عيش', egg: 'بيضة', cake: 'تورتة',
  icecream: 'آيس كريم', pizza: 'بيتزا', water: 'مية',
  sun: 'شمس', moon: 'قمر', star: 'نجمة', cloud: 'سحابة', rain: 'مطر', snow: 'تلج', tree: 'شجرة', flower: 'وردة', sea: 'بحر',
  man: 'راجل', woman: 'ست', boy: 'ولد', girl: 'بنت', grandpa: 'جدو', grandma: 'تيتة', baby: 'بيبي', family: 'عيلة',
  hand: 'إيد', ear: 'ودن', eye: 'عين', face: 'وش',
  ball: 'كورة', toy: 'لعبة', book: 'كتاب', pencil: 'قلم', paint: 'فرشاة', music: 'مزيكا', puzzle: 'بازل', robot: 'روبوت',
  up: 'فوق', down: 'تحت', loud: 'عالي', soft: 'واطي', clock: 'ساعة', bag: 'شنطة',
};
export const PICTURE_KEYS = Object.keys(PICTURES);

/** Limits that keep a game short for a young child (also checked after the AI answers). */
export const LIMITS = { rounds: [2, 5], options: [2, 4], scenes: [3, 5], cards: [3, 5], text: 90, title: 40, count: [1, 5] } as const;

const str = (description: string) => ({ type: 'string', description });
const picture = { type: 'string', enum: PICTURE_KEYS, description: 'A key from the picture library' };
const option = {
  type: 'object',
  additionalProperties: false,
  required: ['picture', 'label', 'count'],
  properties: { picture, label: str('One or two words, Egyptian Arabic'), count: { type: 'integer', description: 'How many copies of the picture to draw, 1 to 5 (use 1 unless counting matters)' } },
};
const choiceRound = {
  type: 'object',
  additionalProperties: false,
  required: ['prompt', 'options', 'answer'],
  properties: {
    prompt: str('The question read to the child, at most 12 words'),
    options: { type: 'array', items: option, description: '2 to 4 options' },
    answer: { type: 'integer', description: 'Index (from 0) of the right option' },
  },
};

const common = {
  title: str('A short friendly title, at most 5 words'),
  intro: str('One sentence the parent reads before playing'),
  parentTip: str('One practical tip for the parent, at most 20 words'),
};

/** JSON schema per game type, sent to the model as structured output (all objects closed). */
export function gameSchema(type: string, kinds: Readonly<Record<string, GameKind>> = GAME_KINDS): Record<string, unknown> {
  const kind = kinds[type];
  return {
    type: 'object',
    additionalProperties: false,
    required: ['title', 'intro', 'parentTip', ...kind.required],
    properties: { ...common, ...kind.fields },
  };
}

/** Words a game for small children must not contain (fear, violence, adult things). Checked after generation. */
const BLOCKED = ['قتل', 'يقتل', 'دم', 'سلاح', 'سكين', 'مسدس', 'موت', 'يموت', 'مات', 'حرب', 'عفريت', 'شيطان', 'خمرة', 'خمر', 'بيرة', 'سيجارة', 'سجاير', 'مخدرات'];
const PHONE_LIKE = /[0-9٠-٩]{6,}/;
const LINK_LIKE = /(https?:\/\/|www\.|@[a-z0-9-]+\.)/i;

export interface GameProblem {
  path: string;
  problem: string;
}

function texts(v: unknown, path: string, out: { path: string; text: string }[]): void {
  if (typeof v === 'string') out.push({ path, text: v });
  else if (Array.isArray(v)) v.forEach((x, i) => texts(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) texts(x, path ? `${path}.${k}` : k, out);
}

const inRange = (n: number, [lo, hi]: readonly [number, number]) => n >= lo && n <= hi;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const isPic = (v: unknown) => typeof v === 'string' && v in PICTURES;

/** What a game type gets to report problems: `need` records one, `choice` checks a multiple-choice round. */
export interface GameCheck {
  need(ok: boolean, path: string, problem: string): void;
  choice(round: Record<string, unknown>, path: string): void;
}

/**
 * WHY: the six game types used to be two switches on the type in this file (schema and checks) and a third
 * in the fake provider, so adding a type meant editing three places. Each type is now one GameKind: the
 * fields it adds to the schema and the checks it adds to validateGame(). A new type is one new entry,
 * and gameSchema()/validateGame() do not change (Strategy, open/closed).
 */
export interface GameKind {
  /** Properties this type adds to title / intro / parentTip. */
  readonly fields: Record<string, unknown>;
  /** Which of those properties are required. */
  readonly required: string[];
  /** Checks the schema cannot express (counts, library pictures, repeats). */
  validate(content: Record<string, unknown>, check: GameCheck): void;
}

const roundsOf = (c: Record<string, unknown>) => arr(c.rounds) as Record<string, unknown>[];
const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const roundList = (description: string, item: Record<string, unknown>) => ({ rounds: { type: 'array', description, items: item } });

export const GAME_KINDS: Record<GameType, GameKind> = {
  picture_choice: {
    fields: { rounds: { type: 'array', items: choiceRound, description: '3 to 5 rounds' } },
    required: ['rounds'],
    validate(c, { need, choice }) {
      const rounds = roundsOf(c);
      need(inRange(rounds.length, [3, 5]), 'rounds', 'needs 3 to 5 rounds');
      rounds.forEach((r, i) => choice(r, `rounds[${i}]`));
    },
  },
  story_questions: {
    fields: {
      scenes: {
        type: 'array',
        description: '3 to 5 scenes of a tiny story',
        items: { type: 'object', additionalProperties: false, required: ['text', 'picture'], properties: { text: str('One short sentence'), picture } },
      },
      questions: { type: 'array', items: choiceRound, description: '2 or 3 questions about the story' },
    },
    required: ['scenes', 'questions'],
    validate(c, { need, choice }) {
      const scenes = arr(c.scenes) as Record<string, unknown>[];
      const qs = arr(c.questions) as Record<string, unknown>[];
      need(inRange(scenes.length, LIMITS.scenes), 'scenes', 'needs 3 to 5 scenes');
      scenes.forEach((s, i) => {
        need(filled(s.text), `scenes[${i}].text`, 'missing');
        need(isPic(s.picture), `scenes[${i}].picture`, 'not in the picture library');
      });
      need(inRange(qs.length, [2, 3]), 'questions', 'needs 2 or 3 questions');
      qs.forEach((q, i) => choice(q, `questions[${i}]`));
    },
  },
  sequence: {
    fields: roundList('2 or 3 rounds', {
      type: 'object',
      additionalProperties: false,
      required: ['prompt', 'cards'],
      properties: {
        prompt: str('What the child puts in order'),
        cards: {
          type: 'array',
          description: '3 to 5 cards in the RIGHT order (the app shuffles them)',
          items: { type: 'object', additionalProperties: false, required: ['text', 'picture'], properties: { text: str('A very short step'), picture } },
        },
      },
    }),
    required: ['rounds'],
    validate(c, { need }) {
      const rounds = roundsOf(c);
      need(inRange(rounds.length, [2, 3]), 'rounds', 'needs 2 or 3 rounds');
      rounds.forEach((r, i) => {
        const cards = arr(r.cards) as Record<string, unknown>[];
        need(filled(r.prompt), `rounds[${i}].prompt`, 'missing');
        need(inRange(cards.length, LIMITS.cards), `rounds[${i}].cards`, 'needs 3 to 5 cards');
        cards.forEach((k, j) => need(isPic(k.picture), `rounds[${i}].cards[${j}].picture`, 'not in the picture library'));
      });
    },
  },
  follow_steps: {
    fields: roundList('3 to 5 rounds', {
      type: 'object',
      additionalProperties: false,
      required: ['instruction', 'targets', 'distractors'],
      properties: {
        instruction: str('Two or three simple steps in one sentence, e.g. "المس الكورة وبعدين العربية"'),
        targets: { type: 'array', items: picture, description: 'The pictures to touch, in order (2 or 3)' },
        distractors: { type: 'array', items: picture, description: '1 to 3 other pictures shown too' },
      },
    }),
    required: ['rounds'],
    validate(c, { need }) {
      const rounds = roundsOf(c);
      need(inRange(rounds.length, [3, 5]), 'rounds', 'needs 3 to 5 rounds');
      rounds.forEach((r, i) => {
        const t = arr(r.targets);
        const d = arr(r.distractors);
        need(filled(r.instruction), `rounds[${i}].instruction`, 'missing');
        need(inRange(t.length, [2, 3]) && t.every(isPic), `rounds[${i}].targets`, 'needs 2 or 3 library pictures');
        need(inRange(d.length, [1, 3]) && d.every(isPic), `rounds[${i}].distractors`, 'needs 1 to 3 library pictures');
        need(new Set([...t, ...d]).size === t.length + d.length, `rounds[${i}]`, 'a picture is repeated');
      });
    },
  },
  say_it: {
    fields: roundList('3 to 5 rounds', {
      type: 'object',
      additionalProperties: false,
      required: ['prompt', 'picture', 'example'],
      properties: { prompt: str('What the parent asks'), picture, example: str('An example of a good answer by the child') },
    }),
    required: ['rounds'],
    validate(c, { need }) {
      const rounds = roundsOf(c);
      need(inRange(rounds.length, [3, 5]), 'rounds', 'needs 3 to 5 rounds');
      rounds.forEach((r, i) => {
        need(filled(r.prompt), `rounds[${i}].prompt`, 'missing');
        need(isPic(r.picture), `rounds[${i}].picture`, 'not in the picture library');
        need(filled(r.example), `rounds[${i}].example`, 'missing');
      });
    },
  },
  yes_no: {
    fields: roundList('3 to 5 rounds', {
      type: 'object',
      additionalProperties: false,
      required: ['prompt', 'answer'],
      properties: { prompt: str('A yes or no question, e.g. "قطة وبطة شبه بعض؟"'), answer: { type: 'boolean' } },
    }),
    required: ['rounds'],
    validate(c, { need }) {
      const rounds = roundsOf(c);
      need(inRange(rounds.length, [3, 5]), 'rounds', 'needs 3 to 5 rounds');
      rounds.forEach((r, i) => {
        need(filled(r.prompt), `rounds[${i}].prompt`, 'missing');
        need(typeof r.answer === 'boolean', `rounds[${i}].answer`, 'must be true or false');
      });
    },
  },
};

/**
 * Checks a game's content (from the AI or edited by the specialist). Returns every problem found; [] = valid.
 * Structured output already enforces the shape; this adds the limits the schema cannot express and the word checks.
 */
export function validateGame(type: string, content: unknown, kinds: Readonly<Record<string, GameKind>> = GAME_KINDS): GameProblem[] {
  const p: GameProblem[] = [];
  const c = (content ?? {}) as Record<string, unknown>;
  const need = (ok: boolean, path: string, problem: string) => {
    if (!ok) p.push({ path, problem });
  };
  need(typeof c.title === 'string' && c.title.trim().length > 0 && c.title.length <= LIMITS.title, 'title', 'missing or too long');
  need(typeof c.intro === 'string' && c.intro.trim().length > 0, 'intro', 'missing');
  need(typeof c.parentTip === 'string', 'parentTip', 'missing');

  const choice = (r: Record<string, unknown>, path: string) => {
    const opts = arr(r.options) as Record<string, unknown>[];
    need(typeof r.prompt === 'string' && r.prompt.trim().length > 0, `${path}.prompt`, 'missing');
    need(inRange(opts.length, LIMITS.options), `${path}.options`, 'needs 2 to 4 options');
    opts.forEach((o, i) => {
      need(isPic(o.picture), `${path}.options[${i}].picture`, 'not in the picture library');
      need(typeof o.label === 'string' && o.label.trim().length > 0, `${path}.options[${i}].label`, 'missing');
      need(Number.isInteger(o.count) && inRange(o.count as number, LIMITS.count), `${path}.options[${i}].count`, 'must be 1 to 5');
    });
    need(Number.isInteger(r.answer) && (r.answer as number) >= 0 && (r.answer as number) < opts.length, `${path}.answer`, 'not one of the options');
  };

  kinds[type]?.validate(c, { need, choice });

  const all: { path: string; text: string }[] = [];
  texts(c, '', all);
  for (const { path, text } of all) {
    if (path.endsWith('picture') || /\.(targets|distractors)\[/.test(path)) continue;
    if (text.length > LIMITS.text && !path.startsWith('intro') && !path.startsWith('parentTip')) p.push({ path, problem: 'too long for a young child' });
    if (text.length > 300) p.push({ path, problem: 'too long' });
    if (PHONE_LIKE.test(text)) p.push({ path, problem: 'looks like a phone number' });
    if (LINK_LIKE.test(text)) p.push({ path, problem: 'contains a link or an address' });
    const words = text.replace(/[^\p{L}\s]/gu, ' ').split(/\s+/);
    if (words.some((w) => BLOCKED.includes(w) || BLOCKED.some((b) => w === `ال${b}` || w === `و${b}`))) p.push({ path, problem: 'word not suitable for children' });
  }
  return p;
}

/** Strips anything that looks like personal data from the specialist's optional note before it reaches the AI. */
export function cleanNote(note: string | undefined | null): string {
  if (!note) return '';
  return note
    .replace(/[0-9٠-٩]{4,}/g, ' ')
    .replace(/\S+@\S+/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300);
}

export const PROMPT_VERSION = 'lang-games-v1';

export interface PromptInput {
  type: GameType;
  itemNo: number;
  itemText: string;
  ageMonths: number;
  note: string;
}

const TYPE_GUIDE: Record<GameType, string> = {
  picture_choice: 'Each round asks one short question and shows 2 to 4 pictures; exactly one is right.',
  story_questions: 'Tell a tiny everyday story in 3 to 5 scenes (one short sentence each), then ask 2 or 3 questions whose answers are pictures.',
  sequence: 'Each round has 3 to 5 cards of an everyday routine in the right order; the child puts them back in order.',
  follow_steps: 'Each round gives a two- or three-step instruction; the child touches the target pictures in that order.',
  say_it: 'Each round shows one picture and a question the parent asks; the child answers aloud and the parent judges. Give an example answer.',
  yes_no: 'Each round asks a yes or no question; for rhymes use two real everyday words.',
};

/** The system and user messages for one game. No child name or personal data is ever included. */
export function buildPrompt(x: PromptInput): { system: string; user: string } {
  const pictures = PICTURE_KEYS.map((k) => `${k}=${PICTURES[k]}`).join(', ');
  const system = [
    'You write short home-practice language games for young children with Down syndrome who follow the Portage programme, played with a parent on a phone.',
    'Write every child-facing word in simple Egyptian Arabic (colloquial, as a mother speaks to a small child). Short sentences of 2 to 8 words, everyday family life, warm and encouraging.',
    'Never include: names of real people, brands, religion, politics, violence, fear, punishment, illness, food a child must avoid, or anything not suitable for a 3 to 6 year old. Use only the pictures in the library; never invent a picture key.',
    'The game practises exactly the Portage skill given; do not test anything else and do not give medical or diagnostic advice.',
    `Picture library (key=meaning): ${pictures}.`,
    'Answer only with JSON that matches the schema.',
  ].join('\n');
  const user = [
    `Portage language skill (item ${x.itemNo}): ${x.itemText}`,
    `Child's age: ${Math.floor(x.ageMonths / 12)} years ${x.ageMonths % 12} months (developmental level may be lower; keep it easy).`,
    `Game type: ${x.type}. ${TYPE_GUIDE[x.type]}`,
    x.note ? `The specialist adds: ${x.note}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  return { system, user };
}

/** A game's playing record (from the child account). Played rounds are counted, never turned into mastery. */
export interface AttemptInput {
  total: number;
  correct: number;
  durationSec: number;
}

export function checkAttempt(a: AttemptInput): boolean {
  return (
    Number.isInteger(a.total) && a.total >= 1 && a.total <= 20 &&
    Number.isInteger(a.correct) && a.correct >= 0 && a.correct <= a.total &&
    Number.isInteger(a.durationSec) && a.durationSec >= 0 && a.durationSec <= 3600
  );
}
