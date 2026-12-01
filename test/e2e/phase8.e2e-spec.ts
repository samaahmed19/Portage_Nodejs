import { api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let owner: string;
let admin: string;
let sp: string;
let spId: string;
let childId: string;

const motor = (n: number, label?: string) =>
  Array.from({ length: n }, (_, i) => ({ domainId: 'motor', itemNo: i + 1, ageLabel: label, ageFromMonths: 0, ageToMonths: 12, textAr: `حركي ${i + 1}` }));

before(async () => {
  app = await createApp();
  owner = await ownerToken(app);
  await api(app).post('/api/platform/centers').set(bearer(owner))
    .send({ name: 'Amal Center', code: 'amal', adminName: 'Admin', adminPassword: 'Admin@12345' }).expect(201);
  admin = await login(app, 'admin-amal', 'Admin@12345');
  const s = await api(app).post('/api/staff').set(bearer(admin)).send({ displayName: 'Mona', username: 'dr-mona', password: 'Mona@12345' }).expect(201);
  spId = s.body.staff.id;
  sp = await login(app, 'dr-mona', 'Mona@12345');
  const child = await api(app).post('/api/children').set(bearer(sp)).send({ fullName: 'Omar Test', ageYears: 1, ageMonths: 2 });
  childId = child.body.child.id;
});

after(async () => app?.close());

test('the owner manages accounts but never opens children or clinical work', async () => {
  assert.equal((await api(app).get('/api/children').set(bearer(owner))).status, 403);
  assert.equal((await api(app).get(`/api/children/${childId}`).set(bearer(owner))).status, 403);
  assert.equal((await api(app).get('/api/dashboard').set(bearer(owner))).status, 403);
  assert.equal((await api(app).post(`/api/children/${childId}/assessments`).set(bearer(owner))).status, 403);
  const o = await api(app).get('/api/platform/overview').set(bearer(owner));
  assert.equal(o.status, 200);
  assert.ok(o.body.totals.children >= 1);
  assert.ok(!JSON.stringify(o.body).includes('Omar Test'), 'no child names on the owner dashboard');
  assert.equal((await api(app).patch(`/api/platform/accounts/${spId}/move`).set(bearer(owner)).send({})).status, 404);
});

test('generated passwords are lower-case letters and digits; a digits-only username signs in', async () => {
  const r = await api(app).post(`/api/platform/accounts/${spId}/reset-password`).set(bearer(owner)).send({});
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.match(r.body.credentials.password, /^[a-z2-9]{10}$/);
  sp = await login(app, 'dr-mona', r.body.credentials.password);
  await api(app).post('/api/staff').set(bearer(admin)).send({ displayName: 'Hala', username: '12345678', password: 'Hala@12345' }).expect(201);
  const t = await login(app, '12345678', 'Hala@12345');
  assert.ok(t);
});

test('the book keeps versions: the first import is the default and can be restored', async () => {
  await api(app).post('/api/catalog/import/commit').set(bearer(owner)).send({ mode: 'replace', rows: motor(14) }).expect(200);
  await api(app).post('/api/catalog/import/commit').set(bearer(owner)).send({ mode: 'replace', rows: motor(3) }).expect(200);
  const v = await api(app).get('/api/catalog/versions').set(bearer(owner));
  assert.equal(v.body.length, 2);
  assert.equal(v.body.find((x: { isDefault: boolean }) => x.isDefault).activities, 14);
  const r = await api(app).post('/api/catalog/versions/default/restore').set(bearer(owner));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await api(app).get('/api/catalog/activities?domainId=motor').set(bearer(sp))).body.length, 14);
  assert.equal((await api(app).post('/api/catalog/activities').set(bearer(owner)).send({})).status, 404);
  assert.equal((await api(app).get('/api/catalog/export').set(bearer(owner))).status, 404);
});

test('acquisition never changes the assessment; a reassessment carries passes and re-tests failures', async () => {
  const a = (await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp)).expect(201)).body;
  const items = (await api(app).get(`/api/assessments/${a.id}/domains/motor/items`).set(bearer(sp))).body;
  for (let i = 0; i < 3; i++) await api(app).put(`/api/assessments/${a.id}/items/${items[i].id}`).set(bearer(sp)).send({ result: 'pass' }).expect(200);
  for (let i = 3; i < 13; i++) await api(app).put(`/api/assessments/${a.id}/items/${items[i].id}`).set(bearer(sp)).send({ result: 'fail' }).expect(200);
  await api(app).post(`/api/assessments/${a.id}/finish`).set(bearer(sp)).expect(200);

  const plan = (await api(app).post(`/api/assessments/${a.id}/weekly-plans`).set(bearer(sp))
    .send({ itemIds: [items[3].id], explanations: { [items[3].id]: 'Practise twice a day' } }).expect(201)).body;
  const pi = plan.domains[0].items[0];
  assert.equal(pi.explanation, 'Practise twice a day');
  await api(app).put(`/api/weekly-plans/${plan.id}/items/${pi.id}/check`).set(bearer(sp)).send({ result: 'mastered' }).expect(200);
  const after = (await api(app).get(`/api/assessments/${a.id}/domains/motor/items`).set(bearer(sp))).body;
  assert.equal(after[3].result, 'fail', 'the assessment result stays as tested');
  assert.ok(after[3].masteredAt, 'the acquisition shows next to it');

  const progress = (await api(app).get(`/api/children/${childId}/progress`).set(bearer(sp))).body;
  const m = progress.domains.find((d: { domainId: string }) => d.domainId === 'motor');
  assert.equal(m.acquired.length, 1);
  assert.equal(m.needsPractice.length, 9);

  // Reassessment (early, by the admin with a reason): passes carried, failures re-tested in order.
  const r = await api(app).post(`/api/children/${childId}/assessments`).set(bearer(admin)).send({ override: true, reason: 'test' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const ri = (await api(app).get(`/api/assessments/${r.body.id}/domains/motor/items`).set(bearer(admin))).body;
  assert.deepEqual(ri.slice(0, 3).map((x: { carried: boolean; result: string }) => [x.carried, x.result]), [[true, 'pass'], [true, 'pass'], [true, 'pass']]);
  assert.equal(ri[3].prevResult, 'acquired');
  assert.equal(ri[4].prevResult, 'fail');
  assert.equal(ri[3].isNext, true);
  // The previous assessment is untouched.
  const old = (await api(app).get(`/api/assessments/${a.id}`).set(bearer(admin))).body;
  assert.equal(old.status, 'completed');
  assert.equal(old.totals.passed, 3);
});

test('skipping the age stage being tested records passes flagged "skipped"', async () => {
  const list = (await api(app).get(`/api/children/${childId}/assessments`).set(bearer(admin))).body;
  const open = list.find((x: { status: string }) => x.status === 'in_progress');
  const res = await api(app).post(`/api/assessments/${open.id}/domains/motor/skip-stage`).set(bearer(admin));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.skipped, 11);
  const ri = (await api(app).get(`/api/assessments/${open.id}/domains/motor/items`).set(bearer(admin))).body;
  assert.ok(ri.slice(3).every((x: { skipped: boolean; result: string }) => x.skipped && x.result === 'pass'));
  assert.equal(res.body.domain.status, 'completed');
});
