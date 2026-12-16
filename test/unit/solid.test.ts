// Round 1 of SOLID / design patterns: each new structure is tested three ways: every implementation on its own,
// a new implementation added without touching the core code (open/closed), and the old behaviour unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAME_KINDS, GAME_TYPES, GameKind, gameSchema, validateGame } from '../../src/common/portage/language-games';
import { fakeGame, JsonRequest } from '../../src/common/portage/language-games-fake';
import { csvReader, pickReader, TableReader, xlsxReader } from '../../src/common/portage/table-readers';
import { writeXlsxTable } from '../../src/common/portage/xlsx';
import { markedTooEarly } from '../../src/common/portage/cycle-rules';
import { AI_BACKENDS, AiBackendFactory, AiFailure, AnthropicAiBackend, createAiBackend, FakeAiBackend } from '../../src/ai/ai-backends';

// Recorded from the code before the refactor (test/unit/fixtures/language-games-before.json).
const before = JSON.parse(readFileSync(join(__dirname, '..', '..', '..', 'test', 'unit', 'fixtures', 'language-games-before.json'), 'utf8'));

// ------------------------------------------------------------------ game kinds (Strategy)
test('game kinds: one kind per game type', () => {
  assert.deepEqual(Object.keys(GAME_KINDS).sort(), [...GAME_TYPES].sort());
});

test('game kinds: the schema of every type is exactly what it was before the refactor', () => {
  for (const t of GAME_TYPES) assert.deepEqual(gameSchema(t), before.schemas[t], t);
});

test('game kinds: validateGame finds exactly the same problems as before (31 recorded cases)', () => {
  for (const c of before.checks) assert.deepEqual(validateGame(c.type, c.content), c.problems, `${c.type}: ${JSON.stringify(c.content)?.slice(0, 60)}`);
});

test('game kinds: each kind checks its own rule', () => {
  const sayIt = fakeGame(req('say_it')).data as Record<string, unknown>;
  assert.deepEqual(validateGame('say_it', sayIt), []);
  assert.ok(validateGame('yes_no', { ...sayIt, rounds: [{ prompt: 'x', answer: 'yes' }] }).some((p) => p.path === 'rounds[0].answer'));
  assert.ok(validateGame('follow_steps', { title: 't', intro: 'i', parentTip: 'p', rounds: [{ instruction: 'x', targets: ['ball', 'ball'], distractors: ['dog'] }] })
    .some((p) => p.problem === 'a picture is repeated'));
});

test('game kinds: a new type works without changing gameSchema() or validateGame() (open/closed)', () => {
  const colours: GameKind = {
    fields: { colour: { type: 'string' } },
    required: ['colour'],
    validate(c, { need }) {
      need(c.colour === 'red' || c.colour === 'blue', 'colour', 'red or blue only');
    },
  };
  const kinds = { ...GAME_KINDS, colours };
  const schema = gameSchema('colours', kinds) as { required: string[]; properties: Record<string, unknown> };
  assert.deepEqual(schema.required, ['title', 'intro', 'parentTip', 'colour']);
  assert.ok('colour' in schema.properties);
  const base = { title: 'لون', intro: 'يلا', parentTip: 'برافو' };
  assert.deepEqual(validateGame('colours', { ...base, colour: 'red' }, kinds), []);
  assert.deepEqual(validateGame('colours', { ...base, colour: 'green' }, kinds), [{ path: 'colour', problem: 'red or blue only' }]);
});

test('fake games: the same sample per type as before the refactor', () => {
  for (const t of GAME_TYPES) assert.deepEqual(fakeGame(req(t)), before.fake[t], t);
  assert.deepEqual(fakeGame({ system: '', user: '', schema: {}, maxTokens: 1 }), before.fake.none);
});

// ------------------------------------------------------------------ table readers (Strategy + registry)
test('table readers: CSV and XLSX each read their own bytes', async () => {
  const csv = Buffer.from('a,b\n1,2\n');
  assert.equal(pickReader(csv, [xlsxReader, csvReader]), csvReader);
  assert.deepEqual(await csvReader.read(csv), [['a', 'b'], ['1', '2']]);
  const xlsx = writeXlsxTable([['a', 'b'], ['1', '2']]);
  assert.equal(pickReader(xlsx, [xlsxReader, csvReader]), xlsxReader);
  assert.deepEqual(await xlsxReader.read(xlsx), [['a', 'b'], ['1', '2']]);
});

test('table readers: the order decides, and unknown bytes find no reader', () => {
  assert.equal(pickReader(Buffer.from([0, 1, 2, 3, 4, 5]), [xlsxReader, csvReader]), null);
  assert.equal(pickReader(Buffer.alloc(0), [xlsxReader, csvReader]), null);
  // A ZIP is also "text without NUL" for its first bytes? No: it has NULs, so only the XLSX reader takes it.
  assert.equal(pickReader(writeXlsxTable([['x']]), [csvReader, xlsxReader]), xlsxReader);
});

test('table readers: a new format is one new reader in the list (open/closed)', async () => {
  const tsv: TableReader = {
    format: 'tsv',
    canRead: (b) => b.toString('utf8', 0, 4) === 'TSV\n',
    read: (b) => b.toString('utf8').split('\n').slice(1).filter(Boolean).map((l) => l.split('\t')),
  };
  const buf = Buffer.from('TSV\na\tb\n1\t2\n');
  const r = pickReader(buf, [tsv, xlsxReader, csvReader]);
  assert.equal(r?.format, 'tsv');
  assert.deepEqual(await r!.read(buf), [['a', 'b'], ['1', '2']]);
});

// ------------------------------------------------------------------ AI backends (Strategy + dependency inversion)
function req(gameType: string): JsonRequest {
  return { system: 's', user: 'u', schema: { type: 'object' }, maxTokens: 100, hint: { gameType: gameType as never } };
}

const cfg = { apiKey: 'test-key', model: 'claude-sonnet-5-5', apiVersion: '2026-10-21', baseUrl: 'https://ai.example', timeoutMs: 1000 };

function stubFetch(answer: { status?: number; body?: unknown; throws?: Error }) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    if (answer.throws) throw answer.throws;
    const status = answer.status ?? 200;
    return { ok: status >= 200 && status < 300, status, json: async () => answer.body } as Response;
  }) as unknown as typeof fetch;
  return { fn, calls };
}

test('AI backends: the fake backend gives the fake games', async () => {
  assert.deepEqual(await new FakeAiBackend().json(req('yes_no')), fakeGame(req('yes_no')));
});

test('AI backends: Anthropic sends the same request as before and reads the JSON answer', async () => {
  const f = stubFetch({ body: { model: 'm1', stop_reason: 'end_turn', content: [{ type: 'text', text: '{"ok":true}' }], usage: { input_tokens: 5, output_tokens: 7 } } });
  const out = await new AnthropicAiBackend(cfg, { fetch: f.fn, warn: () => {} }).json(req('say_it'));
  assert.deepEqual(out, { data: { ok: true }, model: 'm1', inputTokens: 5, outputTokens: 7 });
  assert.equal(f.calls[0].url, 'https://ai.example/v1/messages');
  assert.deepEqual(f.calls[0].init.headers, { 'content-type': 'application/json', 'x-api-key': 'test-key', 'anthropic-version': '2026-10-21' });
  assert.deepEqual(JSON.parse(String(f.calls[0].init.body)), {
    model: 'claude-sonnet-5-5', max_tokens: 100, system: 's', messages: [{ role: 'user', content: 'u' }],
    output_config: { format: { type: 'json_schema', schema: { type: 'object' } } },
  });
});

test('AI backends: Anthropic failures keep their status, code and message', async () => {
  const run = async (answer: Parameters<typeof stubFetch>[0]) => {
    const warnings: string[] = [];
    try {
      await new AnthropicAiBackend(cfg, { fetch: stubFetch(answer).fn, warn: (m) => warnings.push(m) }).json(req('say_it'));
      return null;
    } catch (e) {
      assert.ok(e instanceof AiFailure);
      return { status: e.status, code: e.code, message: e.message, warnings };
    }
  };
  assert.deepEqual(await run({ status: 429 }), { status: 503, code: 'AI_UNAVAILABLE', message: 'The AI service is busy; try again in a minute', warnings: ['AI service answered 429'] });
  assert.deepEqual(await run({ status: 401 }), { status: 503, code: 'AI_UNAVAILABLE', message: 'The AI service refused the request', warnings: ['AI service answered 401'] });
  assert.deepEqual(await run({ throws: Object.assign(new Error('x'), { name: 'AbortError' }) }), { status: 503, code: 'AI_UNAVAILABLE', message: 'The AI service did not answer', warnings: ['AI request failed: AbortError'] });
  assert.equal((await run({ body: { stop_reason: 'refusal' } }))?.code, 'AI_REFUSED');
  assert.equal((await run({ body: { stop_reason: 'max_tokens' } }))?.message, 'The AI answer was cut off');
  assert.equal((await run({ body: { content: [{ type: 'text', text: 'not json' }] } }))?.message, 'The AI answer was not valid JSON');
});

test('AI backends: the provider name picks the backend; unset or unknown gives none', () => {
  const deps = { fetch: stubFetch({}).fn, warn: () => {} };
  assert.equal(createAiBackend(null, cfg, deps), null);
  assert.equal(createAiBackend('other', cfg, deps), null);
  assert.equal(createAiBackend('fake', cfg, deps)?.name, 'fake');
  assert.equal(createAiBackend('anthropic', cfg, deps)?.name, 'anthropic');
});

test('AI backends: a new provider is one entry in the registry (open/closed)', async () => {
  const echo: AiBackendFactory = () => ({ name: 'echo', json: async (r) => ({ data: { said: r.user }, model: 'echo', inputTokens: 0, outputTokens: 0 }) });
  const b = createAiBackend('echo', cfg, { fetch: stubFetch({}).fn, warn: () => {} }, { ...AI_BACKENDS, echo });
  assert.deepEqual(await b!.json(req('say_it')), { data: { said: 'u' }, model: 'echo', inputTokens: 0, outputTokens: 0 });
});

// ------------------------------------------------------------------ time as a parameter
test('sessions: done or missed only from the session day on (12 hours of slack), now passed in', () => {
  const now = new Date('2026-12-16T10:00:00Z');
  const in13h = new Date('2026-12-16T23:00:00Z');
  const in11h = new Date('2026-12-16T21:00:00Z');
  assert.equal(markedTooEarly('done', in13h, now), true);
  assert.equal(markedTooEarly('missed', in13h, now), true);
  assert.equal(markedTooEarly('done', in11h, now), false);
  assert.equal(markedTooEarly('cancelled', in13h, now), false);
  assert.equal(markedTooEarly('scheduled', in13h, now), false);
  assert.equal(markedTooEarly(undefined, in13h, now), false);
});
