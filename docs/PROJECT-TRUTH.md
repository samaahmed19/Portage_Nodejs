# Smart Portage: project truth (single reference for every document)

Measured from the code on branch `phase-6-from-references`, 2026-11-28 (phases 4, 5 and 6 included). Any number in the book, slides, HTML docs or viva answers comes from here.
Re-measure after every round (commands at the end).

## 1. What it is
A multi-center platform for clinics that rehabilitate children with Down syndrome using the **Portage** method.
Specialists assess each child against the Portage book (Part 1: up to 36 months); guardians follow up at home.
Clients: Flutter (Android, iOS, Web, Windows), Arabic RTL default + English. Server: Node.js (NestJS 11) + PostgreSQL 16.

## 2. Roles and permissions
| Role | Who | Can | Cannot |
|---|---|---|---|
| `platform_owner` | Hidden platform account (created from env on first start) | Create/suspend centers; see every account (hidden too); move accounts between centers; disable/reset any account; **manage the activities catalog** (import/export/add/edit/delete, include/exclude a domain) | — |
| `center_admin` | Main admin of a center (`is_main_admin`, one per center, protected) + hidden backup admin `sys-<code>` | Add/delete specialists, grant/revoke admin, reset staff passwords, manage all children of the center, reassign a child's specialist, assessments | Delete the main admin; see other centers (404) |
| `specialist` | Doctor/therapist; may be granted admin (`is_admin`) | Create children; manage **own** children (profile, password reset, devices); run assessments; make weekly plans; re-test plan activities; record / move sessions; own dashboard | Other specialists' children (404) unless admin; start an assessment before it is due |
| `child` | Child account used by the guardian | Fill the child profile and contacts, photo, change password, own devices; read the plans and **mark each activity done / not done at home**; see the cycle and next session; notifications | Anything staff-side; session notes |
| guest (`is_guest`) | Specialist in the read-only "showcase" center | Read everything in the showcase center | Any non-GET request (server refuses `GUEST_READ_ONLY`) |

Rules: one child ↔ one specialist (composite FK `(center_id, specialist_id)`); one specialist ↔ many children. Tenant and role are reloaded from the DB on every request (JWT carries only `sub` + `sid`). Cross-center access = **404**.

## 3. API: 78 routes, 13 controllers (12 files), global prefix `/api`
| Module | Routes | Access |
|---|---|---|
| auth | 8 (login, guest, logout, me, change-password, sessions ×3) | login/guest public (throttled 20 and 30 per 15 min/IP), rest signed-in |
| profile (+ accounts photo) | 6 | signed-in, own account |
| children | 11 | owner, center admin, specialist |
| staff | 11 | owner, center admins |
| platform | 8 | owner |
| catalog | 10 | read: owner/admin/specialist; write: owner |
| assessments | 8 | owner, center admin, child's specialist |
| weekly plans | 5 | create / re-test: owner, center admin, child's specialist; read: + the child account; home mark: the child account |
| cycles, sessions, dashboard | 6 | cycle: staff + the child account; sessions, dashboard, layout: staff and owner |
| notifications | 2 | every signed-in account (own notifications) |
| activity log | 2 | center log: center admins, owner; child history: staff who manage the child |
| health | 1 | public |
Full list: `docs/API.md`, `docs/openapi.yaml`. Errors: `{ statusCode, code, message, fields }`, 35 stable codes (`src/common/errors/app-error.ts`).

## 4. Database: 6 migrations, 15 tables (+ `schema_migrations`)
- `0001_auth_foundation`: `centers`, `users`, `children`, `user_contacts`, `user_sessions`, `audit_logs` (append-only by trigger).
- `0002_catalog_assessment_guest`: `portage_domains` (6 seeded), `portage_activities`, `assessments`, `assessment_domains`, `assessment_items`; `users.is_guest`.
- `0003_weekly_plans`: `weekly_plans` (one active per child), `weekly_plan_items` (copies of failed assessment items).
- `0004_weekly_plan_follow_up`: home mark + re-test result on `weekly_plan_items`; `mastered_at/by/plan_id` on `assessment_items` (result stays `fail`).
- `0005_cycles_sessions_dashboard`: `therapy_sessions`; `assessments.early_reason`; `users.dashboard_layout`.
- `0006_notifications`: `notifications` (one unread row per recipient + kind + thing, merged); audit index (center, actor, time).
- Key constraints: one main admin per center; child cannot be admin; guest cannot be admin; one **open** assessment per child; unique (domain, number) among non-deleted activities.

## 5. Assessment rules
- Snapshot of every activity of the included domains with `age_from_months <= child age` and `< 36` (`PORTAGE_MAX_MONTHS`).
- Answers in book order; earlier answers may change; only the last may be cleared.
- A domain **stops after 10 "cannot do" in a row** (`ASSESSMENT_STOP_AFTER`); domains are independent; finish only when all are stopped/completed, then locked.
- Real catalog (570 rows, 6 domains); up to 36 months: social 51, language 55, self-help 52, cognitive 40, motor 79; infant stimulation excluded by default.

## 5b. Errors report and weekly plan (Feature 3)
- A stopped (or completed) domain sends the specialist straight to the next open domain; after the last one the assessment is finished and the errors report opens.
- The report has one section per assessed domain (steps on top) with the failed activities; the specialist ticks activities (1 to 20, any domains; usually two from one domain and one from another) and sends them to the weekly plan.
- A plan needs a finished assessment; creating one archives the child's previous active plan. The guardian sees the active plan on the child's home.

## 5c. Following the weekly plan (Feature 4)
- Same plan for specialist and guardian. The guardian marks each activity of the **active** plan done / not done (409 `PLAN_ARCHIVED` on an older plan).
- The specialist re-tests in the next session: **mastered** sets `mastered_at` on the assessment item (it leaves the errors, shows a check on the assessment, cannot go into a new plan); **not yet** changes nothing. Clearing removes a mastery only if the same plan set it.

## 5d. The cycle, sessions and dashboard (Feature 5)
- Ages 2-36 months. Assessment on entry, then every 8 weeks; one session a week; 8 sessions per cycle; the 8th is the day the next assessment is due.
- Finishing an assessment creates the 8 sessions (first 7 days later, same time). Sessions: attended / missed / cancelled / scheduled, move (optionally the following ones), staff-only notes; not marked before their day (`SESSION_IN_FUTURE`).
- Locks: `CHILD_TOO_YOUNG` / `CHILD_TOO_OLD`; `ASSESSMENT_NOT_DUE` until one week before the due day; a center admin or the owner may start early **with a reason** (audited, `early_reason`).
- Dashboard (specialist: own children; admin: center, filter by specialist; owner: all): KPI tiles + cards (today, next 7 days, due, re-test, attention, sessions per week, mastered per week, domains); each account orders and hides cards (`dashboard_layout`).

## 5e. Taken from CS Gawda and SalesERP (phase 6)
- Gawda's password bear (unchanged), notifications bell (plan sent, home marks, mastery, session moved / cancelled), activity log (center) and a child's history, search, Enter / Esc, form drafts, section tips (ERP).
- Not taken without approval (new packages): WhatsApp / mail buttons, sounds, desktop toasts, push, face login, offline mode.

## 6. Seed and defaults
- Platform owner from `PLATFORM_OWNER_USERNAME` / `PLATFORM_OWNER_PASSWORD` (first start only).
- Catalog from `seed-private/portage_activities.csv` (git-ignored, licensed) when empty.
- Showcase center `showcase` + guest account (random password, 24 h sessions) when `GUEST_ENABLED=true`; 3 sample children; the finished sample assessment gets a sample weekly plan (one activity mastered, one waiting for the re-test, one not done) and a running cycle moved 3 weeks back (sessions 1-2 attended, 3 missed).
- Dev only (`SEED_DEMO=true`, refused in production): center `demo` with `admin-demo`, `sys-demo` (hidden), `dr-demo`, child `ahmeddemo`.
- Child default password `CHILD_DEFAULT_PASSWORD` (default `123@portage`). Child usernames: first name in Latin + 3 random letters, lower-case, unique, never change.
- Security defaults: 5 wrong passwords → 10-minute lock; max 5 devices per account; tokens 12 h staff / 90 days child; photos ≤ 2 MB, type checked from bytes.

## 7. Settings (env names; values never in git)
`DATABASE_URL`, `DATABASE_URL_TEST`, `JWT_SECRET` (≥ 32), `CLIENT_URL`, `PORT`, `TRUST_PROXY`, `UPLOADS_DIR`, `CHILD_DEFAULT_PASSWORD`, `STAFF_TOKEN_HOURS`, `CHILD_TOKEN_DAYS`, `MAX_DEVICES_PER_USER`, `PLATFORM_OWNER_USERNAME`, `PLATFORM_OWNER_PASSWORD`, `SEED_DEMO`, `PORTAGE_MAX_MONTHS`, `ASSESSMENT_STOP_AFTER`, `CATALOG_SEED_FILE`, `GUEST_ENABLED`.
Local ports: API 5000, app 8090, Postgres 5433.

## 8. Size (measured)
| Item | Count |
|---|---|
| Backend TypeScript files in `src/` / lines | 76 / 6,725 |
| Backend controllers / routes | 13 (12 files) / 78 |
| Stable error codes | 35 |
| Backend tests | 4 unit files (38 tests, all pass here) + 2 e2e specs (written, not run) |
| SQL migrations / tables | 6 / 15 |
| Flutter Dart files in `lib/` (without generated l10n) / lines | 92 / 11,108 |
| Flutter features | 14 (about, activity_log, assessment, auth, catalog, children, cycles, home, notifications, platform, profile, search, staff, weekly_plan) |
| Pages / dialogs / bottom sheets | 29 / 2 / 2 |
| l10n keys (each in AR + EN) | 600 |
| Direct pub dependencies | 15 (+ flutter_test, flutter_lints) |

## 9. Verification status
- Run for real on Ubuntu (team machine, 2026-11-28): backend build, migrations, boot, `/api/health` ok (db ok), Flutter web sign-in screen with the bear. Catalog import from the real file: copied, import log not confirmed yet.
- Unit tests 38/38 run here (phase 6). Every migration (0001-0006) run on PostgreSQL 16 here; the new SQL of phases 5-6 prepared against the schema; the notification merge run on real rows.
- Phases 4-6 Flutter code: not built or analysed here (no SDK); `flutter analyze` on the team machine pending.
- Push from this environment refused (403) since phase 6; branches delivered as git bundles.
- Unit tests 24/24 run here (phase 2). e2e tests written, not run yet. `flutter analyze`: 3 findings fixed (re-run pending); assessment answer buttons raised to 48 px.
- Local ports moved to Postgres 5433 / app 8090 after clashes with another project's containers.

## Re-measure
```bash
cd ~/Downloads/Portage_Nodejs && find src -name '*.ts' | wc -l && cat $(find src -name '*.ts') | wc -l && grep -rhoE "@(Get|Post|Put|Patch|Delete)\(" src | wc -l
cd ~/Downloads/Portage_Flutter1 && find lib -name '*.dart' ! -name 'app_localizations*' | wc -l && cat $(find lib -name '*.dart' ! -name 'app_localizations*') | wc -l
```
