import { api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let owner: string;
let admin: string;

// The smallest valid PNG (1x1).
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

const member = (id: string, nameAr: string) => ({ id, group: 'student', nameAr, nameEn: '', color: 'sun', links: [{ type: 'email', value: `${id}@example.com` }] });

before(async () => {
  app = await createApp();
  owner = await ownerToken(app);
  await api(app).post('/api/platform/centers').set(bearer(owner))
    .send({ name: 'Nour Center', code: 'nour', adminName: 'Admin', adminPassword: 'Admin@12345' }).expect(201);
  admin = await login(app, 'admin-nour', 'Admin@12345');
});

after(async () => app?.close());

test('anyone reads the team, even signed out', async () => {
  const res = await api(app).get('/api/dev-team');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.members));
});

test('only the platform owner saves; a center admin gets 403', async () => {
  const denied = await api(app).put('/api/dev-team').set(bearer(admin)).send({ members: [member('sama', 'سما')] });
  assert.equal(denied.status, 403);
  const signedOut = await api(app).put('/api/dev-team').send({ members: [] });
  assert.equal(signedOut.status, 401);
  const ok = await api(app).put('/api/dev-team').set(bearer(owner)).send({ members: [member('sama', 'سما'), member('dina', 'دينا')] });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual(ok.body.members.map((m: { id: string }) => m.id), ['sama', 'dina']);
  assert.equal(ok.body.members[0].nameEn, 'سما'); // filled from the other language
  assert.equal(ok.body.members[0].photoVersion, null);
});

test('duplicate ids, bad colours and unknown link types are refused', async () => {
  const dup = await api(app).put('/api/dev-team').set(bearer(owner)).send({ members: [member('a', 'A'), member('a', 'B')] });
  assert.equal(dup.status, 400);
  const color = await api(app).put('/api/dev-team').set(bearer(owner)).send({ members: [{ ...member('a', 'A'), color: '#ff0000' }] });
  assert.equal(color.status, 400);
  const link = await api(app).put('/api/dev-team').set(bearer(owner)).send({ members: [{ ...member('a', 'A'), links: [{ type: 'javascript', value: 'x' }] }] });
  assert.equal(link.status, 400);
});

test('photos: owner uploads, anyone views, removing the member removes the photo', async () => {
  const notImage = await api(app).post('/api/dev-team/members/sama/photo').set(bearer(owner)).attach('photo', Buffer.from('hello'), 'a.png');
  assert.equal(notImage.status, 400);
  const unknown = await api(app).post('/api/dev-team/members/nobody/photo').set(bearer(owner)).attach('photo', PNG, 'a.png');
  assert.equal(unknown.status, 404);
  const up = await api(app).post('/api/dev-team/members/sama/photo').set(bearer(owner)).attach('photo', PNG, 'a.png');
  assert.equal(up.status, 201, JSON.stringify(up.body));
  assert.equal(up.body.members[0].photoVersion, 1);
  const img = await api(app).get('/api/dev-team/members/sama/photo');
  assert.equal(img.status, 200);
  assert.equal(img.headers['content-type'], 'image/png');
  await api(app).put('/api/dev-team').set(bearer(owner)).send({ members: [member('dina', 'دينا')] }).expect(200);
  assert.equal((await api(app).get('/api/dev-team/members/sama/photo')).status, 404);
  assert.equal((await api(app).get('/api/dev-team/members/BAD!/photo')).status, 400);
});
