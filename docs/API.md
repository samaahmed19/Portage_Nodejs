# Smart Portage API (phase 6: + notifications and the activity log)

Base URL: `/api`. JSON in and out. Every route needs `Authorization: Bearer <token>` except `POST /auth/login`, `POST /auth/guest` and `GET /health`.

## Errors
Always `{ "statusCode": 400, "code": "VALIDATION_FAILED", "message": "...", "fields": { "fullName": "..." } }`.
The app translates by `code`:

| code | status | meaning |
|---|---|---|
| VALIDATION_FAILED / INVALID_ID | 400 | bad input |
| INVALID_CREDENTIALS | 401 | wrong sign-in (same answer for unknown user, wrong password, locked, disabled) |
| UNAUTHORIZED | 401 | no/expired/revoked session |
| FORBIDDEN | 403 | role not allowed |
| CENTER_SUSPENDED | 403 | the account's center is suspended |
| NOT_FOUND | 404 | missing **or belongs to someone you cannot see** (never 403 for other centers) |
| DUPLICATE_VALUE | 409 | unique value taken (`fields` says which) |
| SPECIALIST_HAS_CHILDREN | 409 | move the children first (`reassignToId`) |
| MAIN_ADMIN_PROTECTED | 403 | main admin cannot be changed/deleted this way |
| WRONG_PASSWORD, WEAK_PASSWORD, INVALID_SPECIALIST, CANNOT_REMOVE_SELF | 400 | |
| FILE_TOO_LARGE | 413 | photo > 2 MB |
| UNSUPPORTED_FILE | 400 | not JPG/PNG/WebP (checked from the bytes) |
| TOO_MANY_REQUESTS | 429 | rate limit (login: 20 / 15 min / IP; guest: 30 / 15 min / IP) |
| GUEST_READ_ONLY | 403 | a guest tried to change something |
| GUEST_DISABLED | 403 | `GUEST_ENABLED=false` |
| IMPORT_PARSE_FAILED | 400 | the uploaded file could not be read |
| PDF_NOT_AVAILABLE | 400 | PDF reading needs `pdfjs-dist` on the server (not installed yet) |
| CATALOG_EMPTY | 409 | no activities in the included domains for this child's age |
| ASSESSMENT_IN_PROGRESS | 409 | the child already has an open assessment (`fields.assessmentId`) |
| ASSESSMENT_LOCKED | 409 | the assessment is finished or cancelled |
| ANSWER_OUT_OF_ORDER | 409 | answer the next activity, or change an earlier one; clearing is only for the last answer |
| DOMAIN_STOPPED | 409 | the domain stopped (N fails in a row); only change an earlier answer |
| ASSESSMENT_NOT_READY | 409 | some domains are not stopped/completed yet; or a weekly plan was requested before finishing |
| ASSESSMENT_NOT_DUE | 409 | the next assessment opens one week before its due day (8 weeks after the last one); `fields.dueOn`, `fields.daysLeft`, `fields.canOverride` |
| CHILD_TOO_YOUNG / CHILD_TOO_OLD | 409 | the assessment covers 2 to 36 months; `fields.minMonths`, `fields.maxMonths` |
| SESSION_IN_FUTURE | 409 | a session is marked done or missed on its day or later |
| SESSIONS_EXIST | 409 | the cycle of this assessment already has its sessions |
| PLAN_ARCHIVED | 409 | the guardian marked an activity of a plan that a newer plan replaced |
| PLAN_ITEMS_INVALID | 400 | the selection is empty, has more than 20 activities, or contains an activity the child did not fail (`fields.itemIds` = `empty`, `too_many`, `not_failed`; `fields.ids`) |

## Roles
`platform_owner` (hidden) · `center_admin` (main admin + hidden backup `sys-<code>`) · `specialist` (may be granted admin) · `child` (used by the guardian).

## Endpoints

### Auth
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | /auth/guest | public | `{ deviceId?, deviceName?, platform? }` → same as login, for the read-only showcase center (24 h) |
| POST | /auth/login | public | `{ identifier, password, deviceId?, deviceName?, platform? }` → `{ token, expiresAt, deviceId, user }`. Identifier = username, or a phone/email enabled for sign-in |
| POST | /auth/logout | any | ends this device's session |
| GET | /auth/me | any | account summary |
| POST | /auth/change-password | any | `{ currentPassword, newPassword }`; other devices signed out |
| GET | /auth/sessions | any | connected devices |
| DELETE | /auth/sessions/:id | any | sign one device out |
| POST | /auth/sessions/revoke-others | any | sign out all other devices |

### Profile (own account)
| GET | /profile | profile + contacts (+ child data, completeness) |
| PATCH | /profile | `{ displayName?, locale?, theme?, child?: { fullName, nameEn, birthDate, gender, guardianName, guardianRelation, address, notes } }` |
| PUT | /profile/contacts | `{ contacts: [{ kind, value, label?, isPrimary? }] }` (replaces all) → includes `loginConflicts` |
| POST | /profile/photo | multipart `photo` (≤ 2 MB, JPG/PNG/WebP) |
| DELETE | /profile/photo | |
| GET | /accounts/:id/photo | photo bytes for anyone allowed to see the account |

### Children (specialists, center admins, platform)
| GET | /children?q=&specialistId=&centerId= | specialist: own children; admin: whole center |
| POST | /children | `{ fullName*, ageYears*, ageMonths?, nameEn?, phone?, specialistId?, centerId? }` → `{ child, credentials: { username, password }, next: { step: 'assessment', childId } }` |
| GET | /children/:id | full profile |
| PATCH | /children/:id/profile · PUT /children/:id/contacts · POST /children/:id/photo | edit like /profile |
| PATCH | /children/:id/specialist | admins: `{ specialistId }` |
| POST | /children/:id/reset-password | `{ newPassword? }` (empty → default) → credentials; all devices signed out |
| GET | /children/:id/sessions · DELETE /children/:id/sessions/:sid · POST /children/:id/sessions/revoke-all | |

### Staff (center admins, platform)
| GET | /staff?centerId= | specialists + admins (hidden accounts only for the platform) |
| POST | /staff | `{ displayName*, username?, password?, phone?, email?, isAdmin?, centerId? }` → credentials |
| GET | /staff/:id | |
| PATCH | /staff/:id/profile · PUT /staff/:id/contacts | |
| DELETE | /staff/:id | `{ reassignToId? }` required when they follow children |
| POST / DELETE | /staff/:id/admin | grant / revoke admin rights |
| POST | /staff/:id/reset-password | `{ newPassword? }` (empty → generated, shown once) |
| GET | /staff/:id/sessions · POST /staff/:id/sessions/revoke-all | |

### Platform (owner only)
| GET / POST | /platform/centers | POST: `{ name, code, phone?, address?, adminName, adminUsername?, adminPassword? }` → center + main admin + hidden backup admin (password shown once) |
| PATCH | /platform/centers/:id | `{ name?, status?: active|suspended, phone?, address? }` |
| POST | /platform/centers/:id/backup-admin/reset | new backup admin password (shown once) |
| GET | /platform/overview | phase 8: `{ totals: { centers, centersActive, admins, specialists, children, disabledAccounts, neverSignedIn, active30d }, centers: [{ id, name, code, status, staffCount, childrenCount, active30d, lastSignInAt }] }`. Counts only, no child names |
| GET | /platform/accounts?centerId=&role=&q= | every account, hidden ones included |
| PATCH | /platform/accounts/:id/status | `{ status: active|disabled }` |
| POST | /platform/accounts/:id/reset-password | `{ newPassword? }` (generated passwords: 10 lower-case letters and digits) |

Phase 8: accounts no longer move between centers (`PATCH /platform/accounts/:id/move` was removed). The platform owner has no access to children's profiles, assessments, plans or sessions: those routes answer 403 for the owner.

### Activities catalog (Portage book; global, not per center)
Reading: platform owner, center admins, specialists (and the guest). Writing: platform owner only.
| Method | Path | Notes |
|---|---|---|
| GET | /catalog/domains | 6 domains with counts; `inAssessment` (infant stays off until the supervisor decides; no route changes it any more) |
| GET | /catalog/activities?domainId=&q= | ordered by domain + number; `q` ignores Arabic letter variants |
| POST | /catalog/import/preview | multipart `file` (CSV, XLSX, PDF; ≤ 10 MB) → `{ format, rows[{line, domainId, itemNo, ..., errors[], warnings[]}], headerErrors, summary }`. Saves nothing |
| POST | /catalog/import/commit | `{ mode: replace|merge, rows }` (the reviewed rows) → `{ inserted, updated, removed }`; the new book is kept as a version |
| GET | /catalog/versions | phase 8: kept books, newest first: `[{ id, kind, label, activities, isDefault, isCurrent, createdAt, createdByName }]`; the first one (`portage.csv`) is the default |
| POST | /catalog/versions/default/restore | puts the default book back (409 `NO_DEFAULT_BOOK` if none was kept) |
| POST | /catalog/versions/:id/restore | puts that version back; the replaced book is kept too |

Phase 8: activities are not added, edited or deleted one by one, and there is no export or empty template (the routes were removed). Assessments keep their frozen copy of each item, so a restore never changes them.

### Assessment (child's specialist, center admins)
| Method | Path | Notes |
|---|---|---|
| GET | /children/:id/assessments | newest first (cancelled ones hidden) |
| POST | /children/:id/assessments | starts one: a frozen copy of every activity from month 0 up to the child's age (capped at `PORTAGE_MAX_MONTHS`, 36 = Part 1) |
| GET | /assessments/:id | totals + per-domain progress (`status` pending/in_progress/stopped/completed, `consecutiveFails`, `stopAfter`) + `readyToFinish` |
| GET | /assessments/:id/domains/:domainId/items | the domain's activities in order with `result`, `isNext`, `locked` |
| PUT | /assessments/:id/items/:itemId | `{ result: pass|fail|null }`. In order only; after `ASSESSMENT_STOP_AFTER` (10) fails in a row the domain stops (`justStopped: true`). Changing an earlier answer re-evaluates the domain (it can reopen) |
| POST | /assessments/:id/finish | locks it (all domains stopped/completed) |
| POST | /assessments/:id/cancel | 204 |
| GET | /assessments/:id/errors | the "cannot do" activities grouped by domain (input for Feature 3) |
| POST | /assessments/:id/domains/:domainId/skip-stage | phase 8: passes the open items of the age stage holding the next item, marked `skipped: true`; the order stays. → `{ skipped, justCompleted }` |
| GET | /children/:id/progress | phase 8: `{ latestAssessmentId, latestAssessmentAt, domains: [{ domainId, nameAr, nameEn, passed, failed, acquired[], needsPractice[], home }] }` |

Phase 8 reassessment: a new assessment copies the passes of the last finished one (`carried: true`, not asked again) and gives every item `prevResult` (`pass`, `fail` or `acquired`). Failed and acquired items are asked again in book order, so the two assessments can be compared item by item. Older assessments are never changed.

### Errors report and weekly plan (Feature 3)
| Method | Path | Access | Notes |
|---|---|---|---|
| GET | /assessments/:id/errors | center admin, child's specialist | the "cannot do" activities grouped by domain: `{ total, mastered, domains: [{ domainId, nameAr, nameEn, items: [{ id, position, itemNo, ageLabel, textAr, textEn, mastered, masteredAt, prevResult, explanation, suggested }] }] }` (`suggested` = in the last plan and still not acquired). `total` counts the activities still not mastered; a mastered one cannot go into a new plan |
| POST | /assessments/:id/weekly-plans | center admin, child's specialist | `{ itemIds: uuid[1..20], weekStart?: YYYY-MM-DD, notes?, explanations?: { [itemId]: text } }` → the plan. Each item keeps an `explanation` for the family (the specialist's text, else the book's note). The assessment must be finished. Archives the child's previous active plan |
| GET | /children/:id/weekly-plans | + the child account itself | newest first, with items grouped by domain |
| GET | /weekly-plans/:id | + the child account itself | one plan |

### Following the weekly plan (Feature 4)
Each plan item carries `homeStatus` (`done`, `not_done` or null), `homeMarkedAt`, `checkResult` (`mastered`, `not_yet` or null), `checkedAt`, `checkedByName`, `mastered`, `masteredAt`; each plan carries `progress: { total, homeDone, homeNotDone, homeOpen, mastered, notYet, toCheck }` (`toCheck` = done at home, not re-tested yet). Both calls return the whole plan.

| Method | Path | Access | Notes |
|---|---|---|---|
| PUT | /weekly-plans/:id/items/:itemId/home | the child account (guardian) of that plan | `{ status: done \| not_done \| null }`. Active plan only, else 409 `PLAN_ARCHIVED` |
| PUT | /weekly-plans/:id/items/:itemId/check | center admin, child's specialist | `{ result: mastered \| not_yet \| null }`. `mastered` records the skill as acquired in `skill_acquisitions` (phase 8; the assessment record itself is never changed); clearing it or `not_yet` removes an acquisition only when this plan set it. The guardian's home mark never counts as acquisition. Allowed on archived plans too |

Assessment items (`GET /assessments/:id/domains/:domainId/items`) carry `masteredAt`; each domain in `GET /assessments/:id` carries `mastered`, and `totals.mastered` sums them. The item's `result` stays `fail`, so the stop rule and the session's history do not change.

### Cycles, sessions and dashboard (Feature 5)
A child is assessed on entry and then every 8 weeks; between two assessments there is one session a week (8 sessions; the 8th is the day the next assessment is due). Finishing an assessment creates its 8 sessions (first one 7 days later, same time). `POST /children/:id/assessments` now takes an optional `{ override: true, reason }` (center admin or owner only) to start before the due window; it is audited and kept in `assessments.early_reason`.

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | /children/:id/cycle | center admin, child's specialist, the child account | `{ ageMonths, minMonths, maxMonths, cycleWeeks, inProgressId, lock: { canStart, code?, dueOn?, daysLeft?, canOverride } \| null (child), current: { assessmentId, cycleNo, week, weeks, startedOn, dueOn, daysLeft, status: running\|due\|overdue, sessions[], done, missed, cancelled, attendance, next } \| null, history: [{ assessmentId, cycleNo, completedAt, early, passed, failed, mastered, domains[] }] }`. Session notes are hidden from the child account |
| GET | /sessions?from=&to=&specialistId=&centerId= | owner, center admin, specialist | sessions between two days (at most 62 days; default today-1 to +14); a specialist sees their own children |
| PATCH | /sessions/:id | center admin, child's specialist | `{ status?: scheduled\|done\|missed\|cancelled, scheduledAt?, shiftFollowing?, notes?, durationMin? }`; `shiftFollowing` moves the later sessions still scheduled by the same amount |
| POST | /assessments/:id/sessions | center admin, child's specialist | `{ firstAt? }` creates the cycle's sessions for an assessment finished before Feature 5 (409 `SESSIONS_EXIST`) |
| GET | /dashboard | center admin, specialist | `{ layout, kpis: { children, inCycle, firstAssessmentNeeded, inProgress, due, overdue, sessionsToday, sessionsWeek, toRecord, attendance, homeRate, toRetest, mastered30 }, today[], week[], due[], retest[], attention[], sessionsTrend[8], masteredTrend[8], domains[] }`. Phase 8: always the caller's own children (admins included), plus `children: [{ id, fullName, ageMonths, hasPhoto, photoVersion, assessmentStatus: none\|in_progress\|running\|due\|overdue, openAssessmentId, lastAssessmentAt, nextAssessmentOn, training: { planId, total, homeDone, toCheck } \| null }]` for the child cards |
| PUT | /dashboard/layout | owner, center admin, specialist | `{ order: card[], hidden: card[] }` (cards: kpis, today, week, due, retest, attention, sessionsTrend, masteredTrend, domains); unknown keys are dropped |

### Notifications and activity log (phase 6, from CS Gawda and the ERP)
Notifications are written in the same transaction as the event and merged while unread (same kind on the same plan or session: `count` + 1). The text is made by the app: `kind` + `data`.

| kind | to | data |
|---|---|---|
| plan_created | the child account | `{ total }` |
| home_marked | the child's specialist | `{ childName }` |
| item_mastered | the child account | `{ itemNo, textAr }` |
| session_moved / session_cancelled | the child account | `{ sessionNo, at, shifted }` |

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | /notifications?unread=true | every signed-in account | `{ unread, items: [{ id, kind, entity, entityId, childId, data, count, createdAt, updatedAt, read }] }`, 60 newest |
| POST | /notifications/read | every signed-in account | `{ ids?: uuid[] }`; omit `ids` to mark all as read |
| GET | /activity-log?actorId=&action=&from=&to=&before=&centerId= | center admins (their center), platform owner | 50 newest per page, `{ items: [{ id, at, action, entity, entityId, actorId, actorName, actorRole, meta, ip }], next }`; `action` is a prefix (`assessment.`); the hidden backup admin and the platform owner are left out of a center's view |
| GET | /children/:id/history?before= | center admin, child's specialist | everything recorded about the child (account, assessments, plans, sessions), sign-ins excluded |

### Development team (phase 7, from CS Gawda's developers page)
Platform-wide and public (the sign-in page links to it). Card colours are theme token names (`teal`, `sea`, `sun`, `sage`, `sand`), never raw colours. Link types: whatsapp, phone, email, linkedin, github, facebook, website.

| Method | Path | Access | Notes |
|---|---|---|---|
| GET | /dev-team | public | `{ version, updatedAt, members: [{ id, group: supervisor\|co_supervisor\|student\|other, nameAr, nameEn, roleAr, roleEn, bioAr, bioEn, studentId, dept, color, links: [{ type, value, label }], photoVersion }] }` in display order |
| PUT | /dev-team | platform owner | `{ members }` replaces the list (max 40, 8 links each, ids `[a-z0-9-]`); a missing name is copied from the other language; photos of removed members are deleted; audited `dev_team.updated` |
| GET | /dev-team/members/:memberId/photo?v= | public | the photo (JPG / PNG / WebP), cached a day |
| POST | /dev-team/members/:memberId/photo | platform owner | multipart `photo`, 2 MB max (413 `FILE_TOO_LARGE`, 400 `UNSUPPORTED_FILE`) |
| DELETE | /dev-team/members/:memberId/photo | platform owner | removes the photo |

### Interactive language games (phase 9, generative AI)

Language domain, items for three to six years (56-95 of the default book; 58, 83 and 84 never, they need personal data).
The AI writes a draft (structured JSON, pictures from a fixed library); the child's specialist edits and approves it;
the child account sees approved games only. Plays are counted, never turned into mastery. Off unless `AI_PROVIDER` is set.
Assessments include these items only when `PORTAGE_MAX_MONTHS` is 72 (default 36 = Part 1).

| Method | Path | Who | Body / result |
|---|---|---|---|
| GET | /weekly-plans/:id/games | child's specialist, center admin, the child | staff: `{ aiEnabled, eligible: [{ planItemId, itemNo, gameTypes }], games }`; child: `{ games }` (approved only) |
| POST | /weekly-plans/:id/items/:itemId/games | child's specialist, center admin | `{ gameType?, note? }` → a draft game. 400 `GAME_NOT_ELIGIBLE`, 422 `GAME_INVALID` / `AI_REFUSED`, 429 `AI_LIMIT_REACHED` (per center per day), 503 `AI_UNAVAILABLE` |
| GET | /language-games/:id | same | `{ id, planId, planItemId, itemNo, gameType, status, content, plays, lastPlayedAt, best }` (+ `sourceModel, promptVersion, edited, createdByName, approvedByName` for staff) |
| PUT | /language-games/:id | child's specialist, center admin | `{ content }`, checked again; back to draft |
| POST | /language-games/:id/approve | child's specialist, center admin | the child sees it and gets a `game_ready` notification; the activity's previous approved game is archived |
| DELETE | /language-games/:id | child's specialist, center admin | 204, archived (kept with its plays) |
| POST | /language-games/:id/attempts | the child | `{ total, correct, durationSec }` → the game with `plays` |

Game types and their `content`: `picture_choice` (rounds of prompt + 2-4 options {picture, label, count} + answer),
`story_questions` (scenes {text, picture} + questions like picture_choice), `sequence` (rounds of 3-5 cards in the right
order), `follow_steps` (instruction + targets + distractors), `say_it` (prompt + picture + example; the parent judges),
`yes_no` (prompt + answer). Every object also has `title`, `intro`, `parentTip`.

### Activity guides (phase 9b, generative AI)

A "how to practise" guide for every activity of the book from birth to three years (all domains), written once per
activity by the AI (`{ goal, materials[], steps[], easier, harder, successSign, safety, summary }`), then approved (and
maybe edited) by each center for itself. Families see approved guides only: each weekly plan item gets `guide` (the
center's approved copy or null), and a new plan's `explanation` defaults to the guide's `summary`. No child data is sent.

| Method | Path | Who | Body / result |
|---|---|---|---|
| GET | /activity-guides?domainId= | center staff | `{ aiEnabled, canGenerate, total, withGuide, approved, job, items: [{ activityId, domainId, itemNo, ageLabel, textAr, guide: { id, approved, newerDraft, content, draft, edited, sourceModel, approvedByName, approvedAt } \| null }] }` |
| POST | /activity-guides/generate | center admin, platform owner | `{ domainId?, all? }` → 202, the run (one at a time; `AI_GUIDES_DAILY_LIMIT` per day, default 300). 409 `GUIDE_JOB_RUNNING` |
| GET | /activity-guides/job | center admin, platform owner | `{ aiEnabled, job: { status: running\|done\|stopped\|failed, total, done, failed, lastError } }` |
| POST | /activity-guides/job/stop | center admin, platform owner | stops the run after the current activity |
| POST | /activity-guides/activities/:activityId/regenerate | center staff | a new draft for one activity (the center's approved copy stays) |
| PUT | /activity-guides/:id/approval | center staff | `{ content? }` approve for this center (as written or edited; checked again: 400 `GUIDE_INVALID`) |
| DELETE | /activity-guides/:id/approval | center staff | 204, families stop seeing it |

### Health
| GET | /health | public | `{ status, db, time }` |
