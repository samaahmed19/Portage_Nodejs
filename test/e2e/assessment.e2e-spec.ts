import { api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let owner: string;
let sp: string;
let childId: string;

/** A tiny catalog: 15 motor activities in the first year, 3 social ones at 2-3 years. */
const rows = [
  ...Array.from({ length: 15 }, (_, i) => ({ domainId: 'motor', itemNo: i + 1, ageFromMonths: 0, ageToMonths: 12, textAr: `حركي ${i + 1}` })),
  ...Array.from({ length: 3 }, (_, i) => ({ domainId: 'social', itemNo: i + 1, ageFromMonths: 24, ageToMonths: 36, textAr: `اجتماعي ${i + 1}` })),
];

before(async () => {
  app = await createApp();
  owner = await ownerToken(app);
  const c = await api(app).post('/api/platform/centers').set(bearer(owner))
    .send({ name: 'Nour Center', code: 'nour', adminName: 'Admin', adminPassword: 'Admin@12345' });
  assert.equal(c.status, 201);
  const admin = await login(app, 'admin-nour', 'Admin@12345');
  await api(app).post('/api/staff').set(bearer(admin)).send({ displayName: 'Sara', username: 'dr-sara', password: 'Sara@12345' }).expect(201);
  sp = await login(app, 'dr-sara', 'Sara@12345');
  const child = await api(app).post('/api/children').set(bearer(sp)).send({ fullName: 'Ahmed', ageYears: 1, ageMonths: 2 });
  childId = child.body.child.id;
});

after(async () => app?.close());

test('starting without activities answers CATALOG_EMPTY', async () => {
  const res = await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp));
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'CATALOG_EMPTY');
});

test('only the platform owner imports; staff can read', async () => {
  const denied = await api(app).post('/api/catalog/import/commit').set(bearer(sp)).send({ mode: 'replace', rows });
  assert.equal(denied.status, 403);
  const ok = await api(app).post('/api/catalog/import/commit').set(bearer(owner)).send({ mode: 'replace', rows });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.inserted, 18);
  const list = await api(app).get('/api/catalog/activities?domainId=motor').set(bearer(sp));
  assert.equal(list.body.length, 15);
});

test('assessment: 14-month-old gets the first-year motor activities only; 10 failures in a row stop the domain', async () => {
  const started = await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp));
  assert.equal(started.status, 201, JSON.stringify(started.body));
  const id = started.body.id;
  const motor = started.body.domains.find((d: { domainId: string }) => d.domainId === 'motor');
  const social = started.body.domains.find((d: { domainId: string }) => d.domainId === 'social');
  assert.equal(motor.totalItems, 15);
  assert.equal(social.totalItems, 0); // 24-36 months stage is above a 14-month-old
  assert.equal(social.status, 'completed');

  const again = await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp));
  assert.equal(again.status, 409);
  assert.equal(again.body.code, 'ASSESSMENT_IN_PROGRESS');

  const items = (await api(app).get(`/api/assessments/${id}/domains/motor/items`).set(bearer(sp))).body;
  // Out of order is refused.
  const skip = await api(app).put(`/api/assessments/${id}/items/${items[3].id}`).set(bearer(sp)).send({ result: 'pass' });
  assert.equal(skip.body.code, 'ANSWER_OUT_OF_ORDER');

  await api(app).put(`/api/assessments/${id}/items/${items[0].id}`).set(bearer(sp)).send({ result: 'pass' }).expect(200);
  let last;
  for (let i = 1; i <= 10; i++) {
    last = await api(app).put(`/api/assessments/${id}/items/${items[i].id}`).set(bearer(sp)).send({ result: 'fail' });
    assert.equal(last.status, 200);
    assert.equal(last.body.justStopped, i === 10);
  }
  assert.equal(last!.body.domain.status, 'stopped');
  assert.equal(last!.body.domain.stoppedAtPosition, 11);
  const after = await api(app).put(`/api/assessments/${id}/items/${items[11].id}`).set(bearer(sp)).send({ result: 'pass' });
  assert.equal(after.body.code, 'DOMAIN_STOPPED');

  // Fixing a mistake reopens the domain.
  const fix = await api(app).put(`/api/assessments/${id}/items/${items[5].id}`).set(bearer(sp)).send({ result: 'pass' });
  assert.equal(fix.body.domain.status, 'in_progress');
  await api(app).put(`/api/assessments/${id}/items/${items[5].id}`).set(bearer(sp)).send({ result: 'fail' }).expect(200);

  const errors = await api(app).get(`/api/assessments/${id}/errors`).set(bearer(sp));
  assert.equal(errors.body.total, 10);
  const done = await api(app).post(`/api/assessments/${id}/finish`).set(bearer(sp));
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.status, 'completed');
  const locked = await api(app).put(`/api/assessments/${id}/items/${items[0].id}`).set(bearer(sp)).send({ result: 'fail' });
  assert.equal(locked.body.code, 'ASSESSMENT_LOCKED');
});

test('guest explores read-only', async () => {
  const g = await api(app).post('/api/auth/guest').send({ deviceId: 'guest-device-1', platform: 'web' });
  assert.equal(g.status, 200, JSON.stringify(g.body));
  assert.equal(g.body.user.isGuest, true);
  const t = g.body.token;
  const kids = await api(app).get('/api/children').set(bearer(t));
  assert.equal(kids.status, 200);
  assert.ok(kids.body.length >= 3);
  const write = await api(app).post('/api/children').set(bearer(t)).send({ fullName: 'X', ageYears: 1 });
  assert.equal(write.status, 403);
  assert.equal(write.body.code, 'GUEST_READ_ONLY');
  await api(app).post('/api/auth/logout').set(bearer(t)).expect(204);
});
