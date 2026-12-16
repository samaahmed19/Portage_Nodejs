import { GameType, PICTURE_KEYS } from './language-games';
import { fakeGuide } from './activity-guides';

export interface JsonRequest {
  system: string;
  user: string;
  schema: Record<string, unknown>;
  maxTokens: number;
  /** Used by the fake provider only, to answer with the right shape. */
  hint?: { gameType?: GameType; guideText?: string };
}

export interface JsonResult {
  data: unknown;
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/** Fixed, valid games for development and tests (AI_PROVIDER=fake): no network, no cost. */
export function fakeGame(req: JsonRequest): JsonResult {
  if (req.hint?.guideText !== undefined) return { data: fakeGuide(req.hint.guideText), model: 'fake', inputTokens: 0, outputTokens: 0 };
  const p = (i: number) => PICTURE_KEYS[i % PICTURE_KEYS.length];
  const base = { title: 'لعبة الكلام', intro: 'يلا نلعب سوا ونتكلم.', parentTip: 'شجّعي طفلك بعد كل إجابة.' };
  const choice = (q: string) => ({
    prompt: q,
    options: [
      { picture: 'ball', label: 'كورة', count: 1 },
      { picture: 'dog', label: 'كلب', count: 1 },
      { picture: 'car', label: 'عربية', count: 1 },
    ],
    answer: 0,
  });
  // One sample per game type, looked up in a table (no switch to edit when a type is added).
  const samples: Record<string, () => Record<string, unknown>> = {
    picture_choice: () => ({ ...base, rounds: [choice('فين الكورة؟'), choice('إيه اللي بنلعب بيه؟'), choice('فين الحاجة المدورة؟')] }),
    story_questions: () => ({
      ...base,
      scenes: [
        { text: 'سارة صحيت الصبح.', picture: 'sun' },
        { text: 'شربت كوباية لبن.', picture: 'cup' },
        { text: 'لعبت بالكورة.', picture: 'ball' },
      ],
      questions: [choice('سارة لعبت بإيه؟'), { ...choice('سارة شربت إيه؟'), options: [{ picture: 'cup', label: 'كوباية', count: 1 }, { picture: 'cake', label: 'تورتة', count: 1 }], answer: 0 }],
    }),
    sequence: () => ({
      ...base,
      rounds: [
        { prompt: 'رتّب الحكاية', cards: [{ text: 'نصحى', picture: 'sun' }, { text: 'نلبس', picture: 'shirt' }, { text: 'ننزل', picture: 'door' }] },
        { prompt: 'رتّب الحكاية', cards: [{ text: 'نجيب الكتاب', picture: 'book' }, { text: 'نقرا', picture: 'eye' }, { text: 'ننام', picture: 'bed' }] },
      ],
    }),
    follow_steps: () => ({
      ...base,
      rounds: [0, 1, 2].map((i) => ({ instruction: 'المس الأولى وبعدين التانية', targets: [p(i * 4), p(i * 4 + 1)], distractors: [p(i * 4 + 2)] })),
    }),
    yes_no: () => ({ ...base, rounds: [{ prompt: 'قطة وبطة شبه بعض؟', answer: true }, { prompt: 'كورة وعربية شبه بعض؟', answer: false }, { prompt: 'نار ودار شبه بعض؟', answer: true }] }),
    say_it: () => ({ ...base, rounds: [0, 1, 2].map((i) => ({ prompt: 'إيه ده؟', picture: p(i), example: 'ده حاجة حلوة' })) }),
  };
  const data = (samples[req.hint?.gameType ?? 'say_it'] ?? samples.say_it)();
  return { data, model: 'fake', inputTokens: 0, outputTokens: 0 };
}
