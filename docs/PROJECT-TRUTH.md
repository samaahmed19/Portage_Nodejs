# Smart Portage: project truth (single reference for every document)

Measured from the code on branch `phase-3-errors-report`, 2026-11-28. Any number in the book, slides, HTML docs or viva answers comes from here.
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
| `specialist` | Doctor/therapist; may be granted admin (`is_admin`) | Create children; manage **own** children (profile, password reset, devices); run assessments | Other specialists' children (404) unless admin |
| `child` | Child account used by the guardian | Fill the child profile and contacts, photo, change password, own devices | Anything staff-side |
| guest (`is_guest`) | Specialist in the read-only "showcase" center | Read everything in the showcase center | Any non-GET request (server refuses `GUEST_READ_ONLY`) |

Rules: one child ↔ one specialist (composite FK `(center_id, specialist_id)`); one specialist ↔ many children. Tenant and role are reloaded from the DB on every request (JWT carries only `sub` + `sid`). Cross-center access = **404**.

## 3. API: 66 routes, 10 controllers (9 files), global prefix `/api`
| Module | Routes | Access |
|---|---|---|
| auth | 8 (login, guest, logout, me, change-password, sessions ×3) | login/guest public (throttled 20 and 30 per 15 min/IP), rest signed-in |
| profile (+ accounts photo) | 6 | signed-in, own account |
| children | 11 | owner, center admin, specialist |
| staff | 11 | owner, center admins |
| platform | 8 | owner |
| catalog | 10 | read: owner/admin/specialist; write: owner |
| assessments | 8 | owner, center admin, child's specialist |
| weekly plans | 3 | create: owner, center admin, child's specialist; read: + the child account |
| health | 1 | public |
Full list: `docs/API.md`, `docs/openapi.yaml`. Errors: `{ statusCode, code, message, fields }`, 29 stable codes (`src/common/errors/app-error.ts`).

## 4. Database: 3 migrations, 13 tables (+ `schema_migrations`)
- `0001_auth_foundation`: `centers`, `users`, `children`, `user_contacts`, `user_sessions`, `audit_logs` (append-only by trigger).
- `0002_catalog_assessment_guest`: `portage_domains` (6 seeded), `portage_activities`, `assessments`, `assessment_domains`, `assessment_items`; `users.is_guest`.
- `0003_weekly_plans`: `weekly_plans` (one active per child), `weekly_plan_items` (copies of failed assessment items).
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

## 6. Seed and defaults
- Platform owner from `PLATFORM_OWNER_USERNAME` / `PLATFORM_OWNER_PASSWORD` (first start only).
- Catalog from `seed-private/portage_activities.csv` (git-ignored, licensed) when empty.
- Showcase center `showcase` + guest account (random password, 24 h sessions) when `GUEST_ENABLED=true`; 3 sample children; the finished sample assessment gets a sample weekly plan.
- Dev only (`SEED_DEMO=true`, refused in production): center `demo` with `admin-demo`, `sys-demo` (hidden), `dr-demo`, child `ahmeddemo`.
- Child default password `CHILD_DEFAULT_PASSWORD` (default `123@portage`). Child usernames: first name in Latin + 3 random letters, lower-case, unique, never change.
- Security defaults: 5 wrong passwords → 10-minute lock; max 5 devices per account; tokens 12 h staff / 90 days child; photos ≤ 2 MB, type checked from bytes.

## 7. Settings (env names; values never in git)
`DATABASE_URL`, `DATABASE_URL_TEST`, `JWT_SECRET` (≥ 32), `CLIENT_URL`, `PORT`, `TRUST_PROXY`, `UPLOADS_DIR`, `CHILD_DEFAULT_PASSWORD`, `STAFF_TOKEN_HOURS`, `CHILD_TOKEN_DAYS`, `MAX_DEVICES_PER_USER`, `PLATFORM_OWNER_USERNAME`, `PLATFORM_OWNER_PASSWORD`, `SEED_DEMO`, `PORTAGE_MAX_MONTHS`, `ASSESSMENT_STOP_AFTER`, `CATALOG_SEED_FILE`, `GUEST_ENABLED`.
Local ports: API 5000, app 8090, Postgres 5433.

## 8. Size (measured)
| Item | Count |
|---|---|
| Backend TypeScript files in `src/` / lines | 64 / 5,391 |
| Backend controllers / routes | 10 (9 files) / 66 |
| Backend tests | 3 unit files (30 tests, all pass here) + 2 e2e specs (written, not run) |
| SQL migrations / tables | 3 / 13 |
| Flutter Dart files in `lib/` (without generated l10n) / lines | 76 / 8,061 |
| Flutter features | 10 (about, assessment, auth, catalog, children, home, platform, profile, staff, weekly_plan) |
| Pages / dialogs | 24 / 2 |
| l10n keys (each in AR + EN) | 397 |
| Direct pub dependencies | 15 (+ flutter_test, flutter_lints) |

## 9. Verification status
- Run for real on Ubuntu (team machine, 2026-11-28): backend build, migrations, boot, `/api/health` ok (db ok), Flutter web sign-in screen with the bear. Catalog import from the real file: copied, import log not confirmed yet.
- Unit tests 24/24 run here. e2e tests written, not run yet. `flutter analyze`: 3 findings fixed (re-run pending); assessment answer buttons raised to 48 px.
- Local ports moved to Postgres 5433 / app 8090 after clashes with another project's containers.

## Re-measure
```bash
cd ~/Downloads/Portage_Nodejs && find src -name '*.ts' | wc -l && cat $(find src -name '*.ts') | wc -l && grep -rhoE "@(Get|Post|Put|Patch|Delete)\(" src | wc -l
cd ~/Downloads/Portage_Flutter1 && find lib -name '*.dart' ! -name 'app_localizations*' | wc -l && cat $(find lib -name '*.dart' ! -name 'app_localizations*') | wc -l
```
