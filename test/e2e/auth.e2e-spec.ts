import { DEFAULT_CHILD_PASSWORD, api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let owner: string;
let adminToken: string;
let centerId: string;

before(async () => {
  app = await createApp();
  owner = await ownerToken(app);
  const res = await api(app).post('/api/platform/centers').set(bearer(owner))
    .send({ name: 'Nour Center', code: 'nour', adminName: 'Center Admin', adminPassword: 'Admin@12345' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  centerId = res.body.center.id;
  assert.equal(res.body.backupAdmin.username, 'sys-nour');
  adminToken = await login(app, 'admin-nour', 'Admin@12345');
});

after(async () => app?.close());

test('health is public', async () => {
  const res = await api(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.db, 'ok');
});

test('protected routes need a token (401 with a stable code)', async () => {
  const res = await api(app).get('/api/auth/me');
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'UNAUTHORIZED');
});

test('same error for unknown user and wrong password', async () => {
  const a = await api(app).post('/api/auth/login').send({ identifier: 'nobody-here', password: 'x' });
  const b = await api(app).post('/api/auth/login').send({ identifier: 'admin-nour', password: 'wrong-password' });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.deepEqual(a.body, b.body);
});

test('hidden backup admin is not listed for the center admin', async () => {
  const res = await api(app).get('/api/staff').set(bearer(adminToken));
  assert.equal(res.status, 200);
  assert.ok(!res.body.some((s: { username: string }) => s.username === 'sys-nour'));
});

test('admin adds a specialist, grants and revokes admin', async () => {
  const created = await api(app).post('/api/staff').set(bearer(adminToken))
    .send({ displayName: 'Sara Ali', username: 'dr-sara', password: 'Sara@12345', phone: '01001112223' });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.staff.id;
  const granted = await api(app).post(`/api/staff/${id}/admin`).set(bearer(adminToken));
  assert.equal(granted.body.isAdmin, true);
  const revoked = await api(app).delete(`/api/staff/${id}/admin`).set(bearer(adminToken));
  assert.equal(revoked.body.isAdmin, false);
  // Staff phones sign in straight away.
  await login(app, '0100 111 2223', 'Sara@12345');
});

test('specialist creates a child: username = name + 3 letters, default password, next = assessment', async () => {
  const sp = await login(app, 'dr-sara', 'Sara@12345');
  const res = await api(app).post('/api/children').set(bearer(sp)).send({ fullName: 'أحمد علي', phone: '01009998887', ageYears: 3, ageMonths: 6 });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.credentials.username, /^ahmed[a-z]{3}$/);
  assert.equal(res.body.credentials.password, DEFAULT_CHILD_PASSWORD);
  assert.equal(res.body.next.step, 'assessment');
  assert.equal(res.body.child.child.ageMonthsAtEntry, 42);

  const childToken = await login(app, res.body.credentials.username, DEFAULT_CHILD_PASSWORD);
  // Phone sign-in is not enabled before the profile is complete.
  const early = await api(app).post('/api/auth/login').send({ identifier: '01009998887', password: DEFAULT_CHILD_PASSWORD });
  assert.equal(early.status, 401);

  const done = await api(app).patch('/api/profile').set(bearer(childToken)).send({
    child: { guardianName: 'Mona', guardianRelation: 'mother', birthDate: '2022-05-01', gender: 'male' },
  });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.child.profileComplete, true);
  await login(app, '01009998887', DEFAULT_CHILD_PASSWORD, 'test-device-0002');
});

test('a specialist cannot see another specialist\'s child (404)', async () => {
  const other = await api(app).post('/api/staff').set(bearer(adminToken))
    .send({ displayName: 'Omar', username: 'dr-omar', password: 'Omar@12345' });
  assert.equal(other.status, 201);
  const omar = await login(app, 'dr-omar', 'Omar@12345');
  const sara = await login(app, 'dr-sara', 'Sara@12345');
  const list = await api(app).get('/api/children').set(bearer(sara));
  const childId = list.body[0].id;
  const res = await api(app).get(`/api/children/${childId}`).set(bearer(omar));
  assert.equal(res.status, 404);
  // The admin sees it.
  const asAdmin = await api(app).get(`/api/children/${childId}`).set(bearer(adminToken));
  assert.equal(asAdmin.status, 200);
});

test('another center cannot see this center\'s data (404, never 403)', async () => {
  const c2 = await api(app).post('/api/platform/centers').set(bearer(owner))
    .send({ name: 'Amal Center', code: 'amal', adminName: 'Amal Admin', adminPassword: 'Amal@12345' });
  assert.equal(c2.status, 201);
  const amal = await login(app, 'admin-amal', 'Amal@12345');
  const list = await api(app).get('/api/children').set(bearer(adminToken));
  const childId = list.body[0].id;
  for (const path of [`/api/children/${childId}`, `/api/accounts/${childId}/photo`, `/api/children/${childId}/sessions`]) {
    const res = await api(app).get(path).set(bearer(amal));
    assert.equal(res.status, 404, path);
  }
  assert.ok(centerId);
});

test('deleting a specialist with children requires reassignment', async () => {
  const staff = await api(app).get('/api/staff').set(bearer(adminToken));
  const sara = staff.body.find((s: { username: string }) => s.username === 'dr-sara');
  const omar = staff.body.find((s: { username: string }) => s.username === 'dr-omar');
  const blocked = await api(app).delete(`/api/staff/${sara.id}`).set(bearer(adminToken)).send({});
  assert.equal(blocked.status, 409);
  assert.equal(blocked.body.code, 'SPECIALIST_HAS_CHILDREN');
  const ok = await api(app).delete(`/api/staff/${sara.id}`).set(bearer(adminToken)).send({ reassignToId: omar.id });
  assert.equal(ok.status, 204);
});

test('main admin is protected', async () => {
  const me = await api(app).get('/api/auth/me').set(bearer(adminToken));
  const res = await api(app).delete(`/api/staff/${me.body.id}`).set(bearer(adminToken)).send({});
  assert.equal(res.status, 400);
  assert.equal(res.body.code, 'CANNOT_REMOVE_SELF');
});

test('revoking a session signs that device out', async () => {
  const t1 = await login(app, 'dr-omar', 'Omar@12345', 'device-aaaaaaaa');
  const t2 = await login(app, 'dr-omar', 'Omar@12345', 'device-bbbbbbbb');
  const list = await api(app).get('/api/auth/sessions').set(bearer(t1));
  const other = list.body.find((s: { current: boolean }) => !s.current);
  await api(app).delete(`/api/auth/sessions/${other.id}`).set(bearer(t1)).expect(204);
  const res = await api(app).get('/api/auth/me').set(bearer(t2));
  assert.equal(res.status, 401);
});
