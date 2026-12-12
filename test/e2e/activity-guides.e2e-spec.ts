// Phase 9b runs with the fake AI (fixed guides, no network).
process.env.AI_PROVIDER = 'fake';
import { DEFAULT_CHILD_PASSWORD, api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let admin: string;
let sp: string;
let childId: string;
let childUsername: string;

const rows = [
  ...Array.from({ length: 4 }, (_, i) => ({ domainId: 'motor', itemNo: i + 1, ageFromMonths: 0, ageToMonths: 12, textAr: `حركي ${i + 1}` })),
  { domainId: 'language', itemNo: 60, ageFromMonths: 36, ageToMonths: 48, textAr: 'لغوي كبير' },
];

const waitJob = async () => {
  for (let i = 0; i < 50; i++) {
    const j = (await api(app).get('/api/activity-guides/job').set(bearer(admin))).body.job;
    if (j && j.status !== 'running') return j;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('guide job did not finish');
};

before(async () => {
  app = await createApp();
  const owner = await ownerToken(app);
  await api(app).post('/api/platform/centers').set(bearer(owner)).send({ name: 'Basma Center', code: 'basma', adminName: 'Admin', adminPassword: 'Admin@12345' }).expect(201);
  admin = await login(app, 'admin-basma', 'Admin@12345');
  await api(app).post('/api/staff').set(bearer(admin)).send({ displayName: 'Sara', username: 'dr-sara', password: 'Sara@12345' }).expect(201);
  sp = await login(app, 'dr-sara', 'Sara@12345');
  await api(app).post('/api/catalog/import/commit').set(bearer(owner)).send({ mode: 'replace', rows }).expect(200);
  const child = await api(app).post('/api/children').set(bearer(sp)).send({ fullName: 'Malak Test', ageYears: 1, ageMonths: 0 });
  childId = child.body.child.id;
  childUsername = child.body.credentials.username;
});

after(async () => app?.close());

test('a background run writes a guide for every activity under three years, and only those', async () => {
  assert.equal((await api(app).post('/api/activity-guides/generate').set(bearer(sp)).send({})).status, 404, 'a plain specialist cannot start a run');
  const r = await api(app).post('/api/activity-guides/generate').set(bearer(admin)).send({});
  assert.equal(r.status, 202, JSON.stringify(r.body));
  const j = await waitJob();
  assert.equal(j.status, 'done');
  assert.equal(j.done, 4);
  const list = (await api(app).get('/api/activity-guides').set(bearer(sp)).expect(200)).body;
  assert.equal(list.total, 4);
  assert.equal(list.withGuide, 4);
  assert.equal(list.approved, 0);
  // A second run has nothing left to write.
  await api(app).post('/api/activity-guides/generate').set(bearer(admin)).send({}).expect(202);
  assert.equal((await waitJob()).total, 0);
});

test('families see a guide only after their center approves it, in the weekly plan', async () => {
  const list = (await api(app).get('/api/activity-guides?domainId=motor').set(bearer(sp))).body;
  const first = list.items.find((i: { itemNo: number }) => i.itemNo === 2);
  const edited = { ...first.guide.draft, summary: 'العبي معاه كل يوم خمس دقايق.' };
  await api(app).put(`/api/activity-guides/${first.guide.id}/approval`).set(bearer(sp)).send({ content: edited }).expect(200);
  const bad = { ...first.guide.draft, steps: [] };
  assert.equal((await api(app).put(`/api/activity-guides/${first.guide.id}/approval`).set(bearer(sp)).send({ content: bad })).body.code, 'GUIDE_INVALID');

  const a = (await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp)).expect(201)).body;
  const items = (await api(app).get(`/api/assessments/${a.id}/domains/motor/items`).set(bearer(sp))).body;
  for (const it of items) await api(app).put(`/api/assessments/${a.id}/items/${it.id}`).set(bearer(sp)).send({ result: 'fail' }).expect(200);
  await api(app).post(`/api/assessments/${a.id}/finish`).set(bearer(sp)).expect(200);
  const pick = items.filter((i: { itemNo: number }) => i.itemNo === 2 || i.itemNo === 3).map((i: { id: string }) => i.id);
  const plan = (await api(app).post(`/api/assessments/${a.id}/weekly-plans`).set(bearer(sp)).send({ itemIds: pick }).expect(201)).body;
  const byNo = (n: number) => plan.domains[0].items.find((i: { itemNo: number }) => i.itemNo === n);
  assert.equal(byNo(2).explanation, 'العبي معاه كل يوم خمس دقايق.');
  assert.equal(byNo(2).guide.summary, 'العبي معاه كل يوم خمس دقايق.');
  assert.equal(byNo(3).guide, null, 'not approved: the family does not see the draft');

  const child = await login(app, childUsername, DEFAULT_CHILD_PASSWORD);
  const seen = (await api(app).get(`/api/weekly-plans/${plan.id}`).set(bearer(child))).body;
  assert.ok(seen.domains[0].items.find((i: { itemNo: number }) => i.itemNo === 2).guide.steps.length >= 3);
  assert.equal((await api(app).get('/api/activity-guides').set(bearer(child))).status, 403);
});
