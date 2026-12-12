// Phase 9 runs with the fake AI (fixed games, no network) and assessments up to six years.
process.env.AI_PROVIDER = 'fake';
process.env.PORTAGE_MAX_MONTHS = '72';
import { DEFAULT_CHILD_PASSWORD, api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let sp: string;
let other: string;
let childToken: string;
let planId: string;
let itemSeq: string;
let itemPersonal: string;

const lang = [56, 57, 58, 59, 60, 66].map((n) => ({ domainId: 'language', itemNo: n, ageFromMonths: 36, ageToMonths: 48, textAr: `لغوي ${n}` }));

before(async () => {
  app = await createApp();
  const owner = await ownerToken(app);
  await api(app).post('/api/platform/centers').set(bearer(owner)).send({ name: 'Noor Center', code: 'noor', adminName: 'Admin', adminPassword: 'Admin@12345' }).expect(201);
  const admin = await login(app, 'admin-noor', 'Admin@12345');
  await api(app).post('/api/staff').set(bearer(admin)).send({ displayName: 'Rana', username: 'dr-rana', password: 'Rana@12345' }).expect(201);
  await api(app).post('/api/staff').set(bearer(admin)).send({ displayName: 'Laila', username: 'dr-laila', password: 'Laila@12345' }).expect(201);
  sp = await login(app, 'dr-rana', 'Rana@12345');
  other = await login(app, 'dr-laila', 'Laila@12345');
  await api(app).post('/api/catalog/import/commit').set(bearer(owner)).send({ mode: 'replace', rows: lang }).expect(200);
  const child = await api(app).post('/api/children').set(bearer(sp)).send({ fullName: 'Yassin Test', ageYears: 4, ageMonths: 1 });
  const childId = child.body.child.id;
  childToken = await login(app, child.body.credentials.username, DEFAULT_CHILD_PASSWORD);

  const a = (await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp)).expect(201)).body;
  const items = (await api(app).get(`/api/assessments/${a.id}/domains/language/items`).set(bearer(sp))).body as { id: string; itemNo: number }[];
  for (const it of items) await api(app).put(`/api/assessments/${a.id}/items/${it.id}`).set(bearer(sp)).send({ result: 'fail' }).expect(200);
  await api(app).post(`/api/assessments/${a.id}/finish`).set(bearer(sp)).expect(200);
  const pick = items.filter((i) => i.itemNo === 66 || i.itemNo === 58).map((i) => i.id);
  const plan = (await api(app).post(`/api/assessments/${a.id}/weekly-plans`).set(bearer(sp)).send({ itemIds: pick }).expect(201)).body;
  planId = plan.id;
  const planItems = plan.domains[0].items as { id: string; itemNo: number }[];
  itemSeq = planItems.find((i) => i.itemNo === 66)!.id;
  itemPersonal = planItems.find((i) => i.itemNo === 58)!.id;
});

after(async () => app?.close());

test('staff see which activities can get a game; personal items never do', async () => {
  const r = (await api(app).get(`/api/weekly-plans/${planId}/games`).set(bearer(sp)).expect(200)).body;
  assert.equal(r.aiEnabled, true);
  assert.deepEqual(r.eligible.map((e: { itemNo: number }) => e.itemNo), [66]);
  assert.equal((await api(app).post(`/api/weekly-plans/${planId}/items/${itemPersonal}/games`).set(bearer(sp)).send({})).body.code, 'GAME_NOT_ELIGIBLE');
});

test('a draft stays hidden from the child until the specialist approves it; plays never become mastery', async () => {
  const g = (await api(app).post(`/api/weekly-plans/${planId}/items/${itemSeq}/games`).set(bearer(sp)).send({ note: 'call 01012345678' }).expect(201)).body;
  assert.equal(g.status, 'draft');
  assert.equal(g.gameType, 'sequence');
  assert.equal(g.sourceModel, 'fake');
  assert.equal((await api(app).get(`/api/weekly-plans/${planId}/games`).set(bearer(childToken))).body.games.length, 0);
  assert.equal((await api(app).get(`/api/language-games/${g.id}`).set(bearer(childToken))).status, 404);
  // Another specialist of the same center (not this child's) cannot see or approve it.
  assert.equal((await api(app).post(`/api/language-games/${g.id}/approve`).set(bearer(other))).status, 404);

  const bad = { ...g.content, rounds: [{ prompt: 'x', cards: [{ text: 'a', picture: 'dragon' }] }] };
  assert.equal((await api(app).put(`/api/language-games/${g.id}`).set(bearer(sp)).send({ content: bad })).body.code, 'GAME_INVALID');

  const ok = (await api(app).post(`/api/language-games/${g.id}/approve`).set(bearer(sp)).expect(200)).body;
  assert.equal(ok.status, 'approved');
  const seen = (await api(app).get(`/api/weekly-plans/${planId}/games`).set(bearer(childToken)).expect(200)).body;
  assert.equal(seen.games.length, 1);
  assert.equal(seen.games[0].sourceModel, undefined, 'review details are for staff');

  const played = (await api(app).post(`/api/language-games/${g.id}/attempts`).set(bearer(childToken)).send({ total: 2, correct: 1, durationSec: 40 }).expect(201)).body;
  assert.equal(played.plays, 1);
  assert.equal((await api(app).post(`/api/language-games/${g.id}/attempts`).set(bearer(childToken)).send({ total: 2, correct: 3, durationSec: 40 })).status, 400);
  const plan = (await api(app).get(`/api/weekly-plans/${planId}`).set(bearer(sp))).body;
  const item = plan.domains[0].items.find((i: { id: string }) => i.id === itemSeq);
  assert.equal(item.mastered ?? false, false);
  assert.equal(item.checkResult, null);
});

test('editing an approved game sends it back to draft', async () => {
  const list = (await api(app).get(`/api/weekly-plans/${planId}/games`).set(bearer(sp))).body.games;
  const g = list[0];
  const edited = (await api(app).put(`/api/language-games/${g.id}`).set(bearer(sp)).send({ content: { ...g.content, title: 'رتّب يومك' } }).expect(200)).body;
  assert.equal(edited.status, 'draft');
  assert.equal(edited.edited, true);
  assert.equal((await api(app).get(`/api/weekly-plans/${planId}/games`).set(bearer(childToken))).body.games.length, 0);
});
