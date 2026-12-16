# Trisomy (Smart Portage): project truth (single reference for every document)

Measured from the code on branch `phase-9-language-games`, 2026-12-16 (phases 1 to 9b included). The app has been called **Trisomy** (تريزومي) since phase 8; "Smart Portage" is the project's working title. Any number in the book, slides, HTML docs or viva answers comes from here.
Re-measure after every round (commands at the end).

## 1. What it is
A multi-center platform for clinics that rehabilitate children with Down syndrome using the **Portage** method.
Specialists assess each child against the Portage book (Part 1: up to 36 months); guardians follow up at home.
Clients: Flutter (Android, iOS, Web, Windows), Arabic RTL default + English. Server: Node.js (NestJS 11) + PostgreSQL 16. Deployed on an Oracle Cloud server (Docker Compose behind Caddy, HTTPS).
Generative AI (phase 9): Claude Sonnet 5.5 through the Anthropic Messages API, server side only, every output reviewed by a specialist.

## 2. Roles and permissions
| Role | Who | Can | Cannot |
|---|---|---|---|
| `platform_owner` | Hidden platform account (created from env on first start) | Create/suspend centers; add a specialist to an active center; disable/reset any account; **activities book**: import a new version, restore the default or any version; platform overview (counts, no child names); start AI guide generation; edit the development team page | Open a child, an assessment, a plan, a cycle or a session (phase 8); move accounts between centers (removed) |
| `center_admin` | Main admin of a center (`is_main_admin`, one per center, protected) + hidden backup admin `sys-<code>` | Add/delete specialists, grant/revoke admin, reset staff passwords, manage all children of the center, reassign a child's specialist, assessments | Delete the main admin; see other centers (404) |
| `specialist` | Doctor/therapist; may be granted admin (`is_admin`) | Create children; manage **own** children (profile, password reset); run assessments (skip an age stage); errors report with explanations; weekly plans; verify plan activities (mastery → `skill_acquisitions`); sessions; own dashboard; **review, edit and approve AI guides and language games** | Other specialists' children (404) unless admin; start an assessment before it is due |
| `child` | Child account used by the guardian | Fill the child profile and contacts, photo, change password; read the plan (with the approved how-to guide) and **mark each activity done / not done at home**; **play approved language games** (attempts recorded); see the cycle and next session; notifications | Anything staff-side; session notes |
| guest (`is_guest`) | Specialist in the read-only "showcase" center | Read everything in the showcase center | Any non-GET request (server refuses `GUEST_READ_ONLY`) |

Rules: one child ↔ one specialist (composite FK `(center_id, specialist_id)`); one specialist ↔ many children. Tenant and role are reloaded from the DB on every request (JWT carries only `sub` + `sid`). Cross-center access = **404**.

## 3. API: 97 routes, 15 controllers, global prefix `/api`
| Module | Routes | Access |
|---|---|---|
| auth | 8 (login, guest, logout, me, change-password, sessions ×3) | login/guest public (throttled), rest signed-in |
| profile (+ accounts photo) | 6 | signed-in, own account |
| children | 11 | center admin, specialist (not the owner since phase 8) |
| staff | 11 | owner, center admins |
| platform | 8 (incl. `GET /platform/overview`) | owner |
| catalog | 8 (versions, import, restore, read) | read: staff; write: owner |
| assessments | 10 (incl. skip-stage, errors report) | center admin, child's specialist |
| weekly plans | 5 | create / verify: staff; read: + child; home mark: child |
| cycles, sessions, dashboard | 6 | staff + the child account (own cycle) |
| notifications | 2 | every signed-in account |
| activity log | 2 | center admins, owner (`OWNER_ACTIONS` only) |
| dev team | 5 | read public; write owner |
| language games | 7 | generate / edit / approve / archive: staff; read approved + attempts: child |
| activity guides | 7 | list / approve / withdraw / regenerate: staff; generate / job / stop: + owner |
| health | 1 | public |
Full list: `docs/API.md`, `docs/openapi.yaml`. Errors: `{ statusCode, code, message, fields }`, 43 stable codes (`src/common/errors/app-error.ts`).

## 4. Database: 10 migrations, 24 tables (+ `schema_migrations`)
- `0001_auth_foundation`: `centers`, `users`, `children`, `user_contacts`, `user_sessions`, `audit_logs` (append-only by trigger).
- `0002_catalog_assessment_guest`: `portage_domains` (6 seeded), `portage_activities`, `assessments`, `assessment_domains`, `assessment_items`; `users.is_guest`.
- `0003_weekly_plans`: `weekly_plans` (one active per child), `weekly_plan_items` (copies of failed assessment items).
- `0004_weekly_plan_follow_up`: home mark + re-test result on `weekly_plan_items`; `mastered_at/by/plan_id` on `assessment_items` (result stays `fail`).
- `0005_cycles_sessions_dashboard`: `therapy_sessions`; `assessments.early_reason`; `users.dashboard_layout`.
- `0006_notifications`: `notifications` (one unread row per recipient + kind + thing, merged); audit index (center, actor, time).
- `0007_dev_team`: `dev_team`, `dev_team_photos` (the editable team page).
- `0008_book_versions_acquisition_reassessment`: `catalog_versions` (default book = version 1, every import kept), `skill_acquisitions` (specialist-verified mastery); reassessment fields on `assessment_items` (`carried_from`, `prev_result`, `skipped`).
- `0009_language_games`: `language_games` (draft / approved / archived), `language_game_attempts`; notification kind `game_ready`.
- `0010_activity_guides`: `activity_guides` (current / replaced), `center_guides` (a center's approved copy), `guide_jobs` (running / done / stopped / failed).
- Key constraints: one main admin per center; child cannot be admin; guest cannot be admin; one **open** assessment per child; unique (domain, number) among non-deleted activities.

## 5. Assessment rules
- Snapshot of every activity of the included domains with `age_from_months <= child age` and `< 36` (`PORTAGE_MAX_MONTHS`, default 36; the 3-6 years language games need 72, a decision for the supervisor).
- Reassessment (phase 8) carries the last passes and shows each item's previous result; failed and acquired items are asked again. "Skip this age stage" records the stage's open items as passed and `skipped`.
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

## 5f. Roles workflow and look (phases 7-8)
- Phase 7: password bear fix, sounds and celebrations (bear, confetti, reduced-motion aware), editable development team page (3D flip cards).
- Phase 8: owner kept out of children's clinical data; owner overview; activities book versions; errors report with previous result, pre-ticked open items and an editable explanation per item; specialist verification writes `skill_acquisitions`; child home redesigned; name **Trisomy**, palette (blue `#3557C9`, sun `#F5B82E`, coral `#F27A5E`, mint `#4FBFA8`, sky, lilac) and new icon.

## 5g. Generative AI (phase 9 and 9b)
- One `AiProvider` (`src/ai/ai.provider.ts`): plain `fetch` to the Claude Messages API, structured outputs (JSON schema), `AI_PROVIDER` = `anthropic` | `fake` (fake refused in production) | empty (off).
- **Language games** (3-6 years, language items 56-95): 6 types (picture choice, story questions, sequence, follow steps, say it, yes/no), pictures from a fixed library of 64 keys, draft until the specialist approves, attempts recorded (plays are not mastery). `AI_DAILY_LIMIT` per center per day (40).
- **How-to guides** (birth to 3 years, every activity): goal, materials, steps, easier, harder, success sign, safety, summary; background job; a center approves (and may edit) its copy; families see only the approved copy in the weekly plan; the summary is the errors report's explanation. `AI_GUIDES_DAILY_LIMIT` for the platform (300).
- Privacy: only the activity text, its age stage and the game type (plus the child's age in months for games) are sent. No names, photos or birth dates; the specialist's note loses long numbers, e-mails and links.

## 6. Seed and defaults
- Platform owner from `PLATFORM_OWNER_USERNAME` / `PLATFORM_OWNER_PASSWORD` (first start only).
- Catalog from `seed-private/portage_activities.csv` (git-ignored, licensed) when empty.
- Showcase center `showcase` + guest account (random password, 24 h sessions) when `GUEST_ENABLED=true`; 3 sample children; the finished sample assessment gets a sample weekly plan (one activity mastered, one waiting for the re-test, one not done) and a running cycle moved 3 weeks back (sessions 1-2 attended, 3 missed).
- Dev only (`SEED_DEMO=true`, refused in production): center `demo` with `admin-demo`, `sys-demo` (hidden), `dr-demo`, child `ahmeddemo`.
- Child default password `CHILD_DEFAULT_PASSWORD` (default `123@portage`). Child usernames: first name in Latin + 3 random letters, lower-case, unique, never change.
- Security defaults: 5 wrong passwords → 10-minute lock; max 5 devices per account; tokens 12 h staff / 90 days child; photos ≤ 2 MB, type checked from bytes.

## 7. Settings (env names; values never in git)
`DATABASE_URL`, `DATABASE_URL_TEST`, `JWT_SECRET` (≥ 32), `CLIENT_URL`, `PORT`, `TRUST_PROXY`, `UPLOADS_DIR`, `CHILD_DEFAULT_PASSWORD`, `STAFF_TOKEN_HOURS`, `CHILD_TOKEN_DAYS`, `MAX_DEVICES_PER_USER`, `PLATFORM_OWNER_USERNAME`, `PLATFORM_OWNER_PASSWORD`, `SEED_DEMO`, `PORTAGE_MAX_MONTHS`, `ASSESSMENT_STOP_AFTER`, `CATALOG_SEED_FILE`, `GUEST_ENABLED`, `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_DAILY_LIMIT`, `AI_GUIDES_DAILY_LIMIT`, `AI_TIMEOUT_MS`.
Local ports: API 5000, app 8090, Postgres 5433.

## 8. Size (measured 2026-12-16)
| Item | Count |
|---|---|
| Backend TypeScript files in `src/` / lines | 96 / 8,833 |
| Backend controllers / services / routes | 15 / 20 / 97 |
| Stable error codes | 43 |
| Backend tests | 9 unit files (69 tests, all pass here) + 6 e2e specs (written, not run: packages not installed here) |
| SQL migrations / tables | 10 / 24 |
| Flutter Dart files in `lib/` (without generated l10n) / lines | 119 / 15,993 |
| Flutter features | 16 (about, activity_log, assessment, auth, catalog, children, cycles, games, guides, home, notifications, platform, profile, search, staff, weekly_plan) |
| Pages | 33 |
| l10n keys (each in AR + EN) | 806 |
| Direct pub dependencies | 16 (+ dev) |
| Flutter tests | 6 files (written, not run here: no Flutter SDK) |

## 9. Verification status
- 2026-12-16 (phase 11, SOLID round 1): table readers, game kinds and AI backends refactored to Strategy + registry, session date rule made pure; 15 new unit tests (69/69 pass here), 3 of them compare with outputs recorded from the old code. Edited Nest files type-checked with stub Nest types; Flutter change syntax-checked only (no SDK). Diagrams: 62 (9 SOLID/pattern fragments added), 584 names checked, none missing.
- 2026-12-16 (phase 10, docs): 53 diagrams redrawn from the code; `docs/diagrams/sources/verify.py` found all 494 names shown in them in the code; the migrations parser matched a migrated PostgreSQL 16 exactly (277 columns, 53 foreign keys). Book rebuilt: 113 pages, 54 figures, 27 tables. Viva Q&A: 381. The diagrams' .drawio files were checked as valid XML here, not opened in the draw.io app.
- 2026-12-16: unit tests 54/54 run here; migrations 0001-0010 run on PostgreSQL 16 (phase 9b); e2e specs and the Flutter build/analyze/tests not run here (no packages, no SDK). The real Claude API not called yet (all AI runs used `fake`).
- Deployed (phase 8) on Oracle Cloud: `https://portage.80-225-67-203.sslip.io`, behind the existing Caddy.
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
