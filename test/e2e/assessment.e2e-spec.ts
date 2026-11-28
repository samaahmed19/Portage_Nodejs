import { DEFAULT_CHILD_PASSWORD, api, bearer, createApp, login, ownerToken } from './helpers';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';

let app: INestApplication;
let owner: string;
let sp: string;
let childId: string;
let assessmentId: string;
let childUsername: string;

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
  childUsername = child.body.credentials.username;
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
  assessmentId = id;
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

test('weekly plan: chosen failed activities become the child plan; the child sees it; a new plan archives the old one', async () => {
  const errors = (await api(app).get(`/api/assessments/${assessmentId}/errors`).set(bearer(sp))).body;
  const motor = errors.domains.find((d: { domainId: string }) => d.domainId === 'motor');
  const picked = motor.items.slice(0, 2).map((i: { id: string }) => i.id);

  const empty = await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: [] });
  assert.equal(empty.status, 400);
  const items = (await api(app).get(`/api/assessments/${assessmentId}/domains/motor/items`).set(bearer(sp))).body;
  const passed = items.find((i: { result: string }) => i.result === 'pass');
  const wrong = await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: [passed.id] });
  assert.equal(wrong.body.code, 'PLAN_ITEMS_INVALID');

  const plan = await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: picked, notes: 'twice a day' });
  assert.equal(plan.status, 201, JSON.stringify(plan.body));
  assert.equal(plan.body.total, 2);
  assert.equal(plan.body.status, 'active');

  const childToken = await login(app, childUsername, DEFAULT_CHILD_PASSWORD);
  const mine = await api(app).get(`/api/children/${childId}/weekly-plans`).set(bearer(childToken));
  assert.equal(mine.status, 200);
  assert.equal(mine.body[0].id, plan.body.id);
  const cannot = await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(childToken)).send({ itemIds: picked });
  assert.equal(cannot.status, 403);

  const second = await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: [picked[0]] });
  assert.equal(second.status, 201);
  const all = (await api(app).get(`/api/children/${childId}/weekly-plans`).set(bearer(sp))).body;
  assert.deepEqual(all.map((p: { status: string }) => p.status), ['active', 'archived']);
});

test('weekly plan follow-up: the guardian marks at home, the specialist confirms mastery, the activity leaves the errors', async () => {
  const childToken = await login(app, childUsername, DEFAULT_CHILD_PASSWORD);
  const before = (await api(app).get(`/api/assessments/${assessmentId}/errors`).set(bearer(sp))).body;
  const motor = before.domains.find((d: { domainId: string }) => d.domainId === 'motor');
  const plan = (await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: [motor.items[2].id, motor.items[3].id] })).body;
  const [first, second] = plan.domains[0].items;

  // The guardian marks the week; staff cannot mark home, another value is refused.
  const marked = await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/home`).set(bearer(childToken)).send({ status: 'done' });
  assert.equal(marked.status, 200, JSON.stringify(marked.body));
  assert.equal(marked.body.domains[0].items[0].homeStatus, 'done');
  assert.equal(marked.body.progress.toCheck, 1);
  await api(app).put(`/api/weekly-plans/${plan.id}/items/${second.id}/home`).set(bearer(childToken)).send({ status: 'not_done' }).expect(200);
  assert.equal((await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/home`).set(bearer(sp)).send({ status: 'done' })).status, 403);
  assert.equal((await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/home`).set(bearer(childToken)).send({ status: 'maybe' })).status, 400);

  // The specialist re-tests: mastered moves the activity out of the errors; "not yet" keeps it.
  assert.equal((await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/check`).set(bearer(childToken)).send({ result: 'mastered' })).status, 403);
  const checked = await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/check`).set(bearer(sp)).send({ result: 'mastered' });
  assert.equal(checked.status, 200, JSON.stringify(checked.body));
  assert.equal(checked.body.domains[0].items[0].mastered, true);
  await api(app).put(`/api/weekly-plans/${plan.id}/items/${second.id}/check`).set(bearer(sp)).send({ result: 'not_yet' }).expect(200);

  const after = (await api(app).get(`/api/assessments/${assessmentId}/errors`).set(bearer(sp))).body;
  assert.equal(after.mastered, before.mastered + 1);
  assert.equal(after.total, before.total - 1);
  const items = (await api(app).get(`/api/assessments/${assessmentId}/domains/motor/items`).set(bearer(sp))).body;
  assert.ok(items.find((i: { id: string }) => i.id === first.assessmentItemId).masteredAt);
  assert.equal(items.find((i: { id: string }) => i.id === second.assessmentItemId).masteredAt, null);

  // A mastered activity cannot go into a new plan; clearing the re-test brings it back to the errors.
  const again = await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: [first.assessmentItemId] });
  assert.equal(again.body.code, 'PLAN_ITEMS_INVALID');
  await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/check`).set(bearer(sp)).send({ result: null }).expect(200);
  assert.equal((await api(app).get(`/api/assessments/${assessmentId}/errors`).set(bearer(sp))).body.mastered, before.mastered);

  // Marking at home is only for the active plan.
  await api(app).post(`/api/assessments/${assessmentId}/weekly-plans`).set(bearer(sp)).send({ itemIds: [motor.items[4].id] }).expect(201);
  const old = await api(app).put(`/api/weekly-plans/${plan.id}/items/${first.id}/home`).set(bearer(childToken)).send({ status: 'done' });
  assert.equal(old.status, 409);
  assert.equal(old.body.code, 'PLAN_ARCHIVED');
});

test('cycle: finishing opens 8 weekly sessions; the next assessment is locked until due; the dashboard counts', async () => {
  const cyc = await api(app).get(`/api/children/${childId}/cycle`).set(bearer(sp));
  assert.equal(cyc.status, 200, JSON.stringify(cyc.body));
  assert.equal(cyc.body.current.sessions.length, 8);
  assert.equal(cyc.body.current.week, 1);
  assert.equal(cyc.body.current.sessions[7].isAssessmentDay, true);
  assert.equal(cyc.body.lock.canStart, false);
  assert.equal(cyc.body.lock.code, 'ASSESSMENT_NOT_DUE');

  // The specialist cannot start early; an admin can, only with a reason.
  const early = await api(app).post(`/api/children/${childId}/assessments`).set(bearer(sp)).send({ override: true, reason: 'x' });
  assert.equal(early.status, 409);
  assert.equal(early.body.code, 'ASSESSMENT_NOT_DUE');
  assert.ok(early.body.fields.dueOn);

  // Sessions: a future one cannot be marked done; moving it can move the following ones too.
  const [s1, s2] = cyc.body.current.sessions;
  assert.equal((await api(app).patch(`/api/sessions/${s1.id}`).set(bearer(sp)).send({ status: 'done' })).body.code, 'SESSION_IN_FUTURE');
  const later = new Date(new Date(s1.scheduledAt).getTime() + 24 * 3600 * 1000).toISOString();
  const moved = await api(app).patch(`/api/sessions/${s1.id}`).set(bearer(sp)).send({ scheduledAt: later, shiftFollowing: true, notes: 'moved' });
  assert.equal(moved.status, 200, JSON.stringify(moved.body));
  const afterMove = (await api(app).get(`/api/children/${childId}/cycle`).set(bearer(sp))).body.current.sessions;
  assert.equal(new Date(afterMove[1].scheduledAt).getTime() - new Date(s2.scheduledAt).getTime(), 24 * 3600 * 1000);
  const childView = (await api(app).get(`/api/children/${childId}/cycle`).set(bearer(await login(app, childUsername, DEFAULT_CHILD_PASSWORD)))).body;
  assert.equal(childView.current.sessions[0].notes, null);
  assert.equal(childView.lock, null);

  const d = await api(app).get('/api/dashboard').set(bearer(sp));
  assert.equal(d.status, 200, JSON.stringify(d.body));
  assert.equal(d.body.kpis.children, 1);
  assert.equal(d.body.kpis.inCycle, 1);
  assert.equal(d.body.sessionsTrend.length, 8);
  const saved = await api(app).put('/api/dashboard/layout').set(bearer(sp)).send({ order: ['week', 'kpis'], hidden: ['domains', 'unknown'] });
  assert.deepEqual(saved.body.hidden, ['domains']);
  assert.equal((await api(app).get('/api/dashboard').set(bearer(sp))).body.layout.order[0], 'week');
  const range = await api(app).get('/api/sessions?from=2020-01-01&to=2021-01-01').set(bearer(sp));
  assert.equal(range.status, 400);
});

test('notifications and the activity log: the guardian hears of plans, the specialist of home marks; admins read the log', async () => {
  const childToken = await login(app, childUsername, DEFAULT_CHILD_PASSWORD);
  const mine = (await api(app).get('/api/notifications').set(bearer(childToken))).body;
  assert.ok(mine.unread >= 1, JSON.stringify(mine));
  assert.ok(mine.items.some((n: { kind: string }) => n.kind === 'plan_created'));
  const spN = (await api(app).get('/api/notifications?unread=true').set(bearer(sp))).body;
  const marked = spN.items.find((n: { kind: string }) => n.kind === 'home_marked');
  assert.ok(marked, JSON.stringify(spN));
  assert.ok(marked.count >= 1);
  await api(app).post('/api/notifications/read').set(bearer(sp)).send({ ids: [marked.id] }).expect(200);
  await api(app).post('/api/notifications/read').set(bearer(childToken)).send({}).expect(200);
  assert.equal((await api(app).get('/api/notifications').set(bearer(childToken))).body.unread, 0);

  // A plain specialist cannot read the center log; the center admin can; the child's history is for its staff.
  assert.equal((await api(app).get('/api/activity-log').set(bearer(sp))).status, 403);
  const admin = await login(app, 'admin-nour', 'Admin@12345');
  const log = await api(app).get('/api/activity-log?action=weekly_plan.').set(bearer(admin));
  assert.equal(log.status, 200, JSON.stringify(log.body));
  assert.ok(log.body.items.length > 0);
  assert.ok(log.body.items.every((x: { action: string }) => x.action.startsWith('weekly_plan.')));
  const hist = await api(app).get(`/api/children/${childId}/history`).set(bearer(sp));
  assert.equal(hist.status, 200);
  assert.ok(hist.body.items.some((x: { action: string }) => x.action === 'assessment.completed'));
  assert.equal((await api(app).get(`/api/children/${childId}/history`).set(bearer(childToken))).status, 403);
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
