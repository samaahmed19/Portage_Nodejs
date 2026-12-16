# Chapter Five | Implementation

## 5.1 Project Structure and Size

The project lives in two Git repositories that always carry branches with the same name, one branch per increment (`phase-0-reference`, `phase-1-auth`, `phase-2-assessment`, `phase-3-errors-report`, `phase-4-weekly-plan`, `phase-5-cycles`, `phase-6-from-references`, `phase-7-fixes`, `phase-8-roles-and-look`, `phase-9-language-games`, the last one also carrying phase 9b, the how-to guides). Nobody pushes to the main branch directly; each increment is reviewed and merged by the team. Every increment ships a change log (`docs/CHANGES-N.md`) that states what was built, which files changed, the database migration, how to try it, the status of each item and the known limits.

TABLE: Size of the code base (measured 16 December 2026, generated files excluded)
| Item | Count |
|---|---|
| Server TypeScript files in `src` / lines | 94 / 8,709 |
| Server controllers / services / routes | 15 / 20 / 97 |
| Stable error codes | 43 |
| SQL migrations / tables | 10 / 24 |
| Server tests | 8 unit test files with 54 tests; 6 end-to-end specifications |
| Client Dart files in `lib` / lines | 119 / 15,993 |
| Client feature modules | 16 |
| Client pages | 33 |
| Interface texts (each in Arabic and English) | 806 |
| Direct client packages | 16 |

The application has been called **Trisomy** since phase 8; Smart Portage remains the name of the project.

## 5.2 Server Implementation

### 5.2.1 Application Bootstrap

A single function, `configureApp`, sets the `/api` prefix, security headers (helmet), CORS from the `CLIENT_URL` setting, the global validation pipe (unknown properties are removed, values are converted to their types) and the exception filter. The same function is used by the production entry point and by the end-to-end tests, so the tests exercise the exact production pipeline. At start, the configuration is validated (for example, the JWT secret must have at least 32 characters), the migrator waits for PostgreSQL (up to 30 attempts, two seconds apart), takes an advisory lock and applies the numbered SQL files in order, each in its own transaction. Authentication failures (wrong database password, unknown database) stop the start at once with a message that names the target database without its password.

### 5.2.2 Data Access

The server uses the `pg` driver with parameterised SQL through a small `DbService` with four methods: `one`, `many`, `exec` and `tx`. Raw SQL was chosen over an ORM so that the queries that matter (row locks, partial indexes, composite keys) are visible and reviewed as written. Identifiers are UUID version 7, which are time-ordered and therefore index-friendly.

### 5.2.3 Authentication, Sessions and Guards

Sign-in accepts a username, or a phone or e-mail enabled for sign-in. The password is checked with bcrypt; five wrong passwords lock the account for ten minutes; unknown user, wrong password, locked and disabled accounts all receive the same `INVALID_CREDENTIALS` answer. A successful sign-in replaces any older session of the same device, signs out the oldest sessions above five devices, inserts a session row with its expiry (12 hours for staff, 90 days for child accounts) and returns a JWT that contains only the user id and the session id.

A global guard handles every request: routes marked `@Public` pass; otherwise the token is verified, the session must exist and not be revoked or expired, and the user (role, center, admin flags, guest flag and status) is reloaded from the database. A suspended center blocks its users. Guest accounts are refused every non-GET request except sign-out (`GUEST_READ_ONLY`). Role checks use `@Roles(...)` and `@CenterAdminOnly()`.

### 5.2.4 Accounts, Children and Staff

`AccountsService` is the only place that creates users and hashes passwords. Child usernames are produced from the first name: a table of common Arabic first names gives their usual Latin spelling, other names are transliterated letter by letter, an English spelling typed by the specialist wins, and three random letters from a readable alphabet are added until the name is free. The child row is linked to its specialist with a composite foreign key on (center, specialist), so the database refuses a specialist of another center. Every create, reset, reassignment and session revocation is written to the audit log in the same transaction.

### 5.2.5 Activities Catalog

The catalog is the only global (not per-center) data, because the Portage guide is the same for every center; only the platform owner may change it. Importing is a two-step process:

- **Preview.** The uploaded file (at most 10 MB) is identified from its bytes, not its name: a PDF signature, a ZIP signature (Excel) or text (CSV). The CSV reader detects the delimiter, quotes and byte-order mark; the XLSX reader is written in TypeScript on top of Node's own `zlib` (it reads the ZIP directory, the shared strings and the first sheet); PDF reading uses `pdfjs-dist` only if it is installed. The rows go through `rowsFromTable`, which maps Arabic or English headers, recognises domain names and their variants, converts age stages written in words to month ranges ("birth to one" becomes 0–12, "under six weeks" 0–1, "six weeks and above" 1–4), lets a stage written once apply to the rows below it, and reports errors (unknown domain, empty text, unreadable or missing age, repeated number) and warnings (number generated, same text as another line, row has a note). Nothing is saved.
- **Commit.** The reviewed rows are sent back with a mode. "Replace" soft-deletes the current activities and inserts the new ones; "merge" updates rows with the same domain and number and adds the rest. Everything happens in one transaction and the answer reports how many rows were inserted, updated and removed.

Export writes the same layout back to CSV (with a byte-order mark and protection against spreadsheet formula injection) or to XLSX (a right-to-left sheet with inline strings), so an exported file can be edited and imported again. Inserting an activity with an existing number shifts the following numbers down in two steps (to a temporary range and back) so the unique index is never violated.

### 5.2.6 The Assessment Engine

Starting an assessment copies, in one transaction, every activity of the included domains whose starting age is not above the child's age and below the configured maximum (36 months). The copy (the snapshot) protects finished assessments from later changes to the catalog. A partial unique index allows one `in_progress` assessment per child; a second start returns `ASSESSMENT_IN_PROGRESS` with the id of the running one, which the client opens.

The rules live in pure functions that are unit-tested on their own. `evaluateDomain` walks the answers of one domain in order and returns the counts, the current run of failures, the stop point and the next index:

```
for each answer in order:
  if empty: stop walking
  answered += 1
  if pass: passed += 1, run = 0
  else:    failed += 1, run += 1
           if run >= stopAfter: stoppedAt = this index, stop walking
status = stopped | pending | completed | in_progress
```

`checkAnswer` decides whether a change is allowed: a new answer only for the next unanswered activity, a change of an existing answer at any time (the domain is re-evaluated and may reopen), clearing only for the last answer, and nothing after the stop point. Each answer runs in a transaction that first locks the assessment row (`SELECT … FOR UPDATE`), so two devices answering at the same moment cannot break the order. When the answer stops a domain, the response carries `justStopped`, and the client shows a dialog and leaves the domain page. Finishing requires every domain to be stopped or completed and locks the assessment.

### 5.2.7 Guest Mode

When guest mode is enabled, the start-up seed makes sure a showcase center exists with a guest specialist (with a random password nobody knows) and three sample children: one with a finished assessment, one in progress and one without an assessment. `POST /auth/guest` opens a 24-hour session for the guest account; the guard enforces read-only access on the server.

### 5.2.8 Weekly Plans

The weekly-plans module turns a selection from the errors report into the child's plan. In one transaction it locks the assessment, checks that it is finished and that the caller may manage the child, and passes the selected ids to a pure function, `checkPlanSelection`, which removes duplicates, refuses an empty selection, more than 20 activities or any activity the child did not fail, and orders the rest by domain and position. The previous active plan is archived, the new plan is inserted with a copy of each activity, and the action is audited. A partial unique index keeps one active plan per child, and composite foreign keys keep the plan inside the child's center. The child account may read its own plans; only staff create them.

### 5.2.9 Following the Weekly Plan

Two calls follow a plan. The guardian's call (`PUT .../home`) is accepted only from the child account that owns the plan and only on the active plan; it stores done, not done or nothing, with the time. The specialist's call (`PUT .../check`) stores mastered, not yet or nothing. Both lock the plan row and the item rows first. A pure function, `masteryChange`, decides what a re-test does to the assessment item behind the activity: "mastered" sets `mastered_at` when the item has no mastery yet; clearing the re-test or "not yet" removes a mastery only when this plan set it, so a mastery confirmed through another plan is never undone by mistake. The assessment item keeps its original result (`fail`), so the stop rule and the record of the session stay true; the errors report and the plan selection leave mastered items out of the choices. Every plan answer carries its progress (done, not done, not marked, mastered, not yet, to re-test), computed by another pure function, `planProgress`.

### 5.2.10 The Assessment Cycle and Weekly Sessions

The cycle rules are pure functions in `cycle-rules.ts`: the dates of the eight sessions, the due day of the next assessment, the state of the cycle on a given day (week n of 8, days left, running, due in the last week or overdue) and the start check. Starting an assessment now locks the child's row, then refuses a child younger than two months or older than the Part 1 limit, and refuses a new assessment until one week before the due day; a center admin or the platform owner may pass `override` with a reason, which is stored on the assessment and in the audit log. Finishing an assessment creates the eight sessions in the same transaction: the first one week later at the same time, and the eighth on the due day. A session can be marked attended or missed only from its day on, moved (with `shiftFollowing` the later scheduled sessions of the cycle move by the same amount), cancelled or annotated; notes are hidden from the child account. For assessments finished before this increment, one call creates the missing sessions.

### 5.2.11 Dashboard

One request returns everything the dashboard shows for the caller's scope: a specialist's own children, a center (optionally one specialist) or every center for the platform owner. It counts children, cycles, assessments due and overdue, sessions today, in the next seven days and to record, the attendance of the last eight weeks, the share of plan activities done at home, the activities to re-test and those mastered in the last thirty days; it lists today's and the week's sessions, the children due, the plans to re-test and the children who need attention (two missed sessions in four weeks, or never assessed); and it returns eight weeks of sessions and masteries and, for each domain, the share of activities the children can do in their latest assessments. Each account's card order and hidden cards are stored as JSON on the account, cleaned against the list of known cards.

### 5.2.12 Notifications and Activity Log

A global `NotificationsService` is called by the plan and session services inside their transactions. It inserts with `ON CONFLICT ... DO UPDATE` against a partial unique index on (recipient, kind, thing) for unread rows, so repeated events add to a counter instead of piling up, and a notification exists only if its event was committed. The text is not stored: the kind and a few values (a name, a number, a date) are turned into words by the application. The activity log reads the append-only audit table: center admins read their center (without the platform owner's and the hidden backup admin's own entries), the platform owner every center, with filters by area, person and dates and pages of fifty; staff read the history of a child they manage (the account, its assessments, plans and sessions).

### 5.2.13 Errors and Audit

`AllExceptionsFilter` turns every error into `{ statusCode, code, message, fields }`. The 43 codes are stable and translated by the client; the server's English message is never shown to users. Database errors are mapped as well (a duplicate value becomes 409 with the field name). The audit table is append-only: a trigger refuses updates and deletes.

### 5.2.14 Book Versions, Verified Skills and the Owner's View (Phases 7 and 8)

Every import of the activities book is kept as a version (`catalog_versions`): the default book is version 1 and the platform owner can restore any version in one transaction. The platform owner no longer opens children's clinical data; an overview page shows counts per center instead. When the specialist confirms a mastery in the session, the skill is written to `skill_acquisitions`, which the progress views and the next assessment read; a reassessment carries the previous passes, shows each item's previous result and asks failed and acquired items again. The development team page is stored in the database and edited by the owner (names, roles and photos). Phase 7 also fixed the password mascot and added sounds and celebrations that respect the reduced-motion setting; phase 8 brought the new name, palette and icon.

### 5.2.15 Generative AI (Phases 9 and 9b)

One class, `AiProvider`, is the only door to a language model. It sends a request with plain `fetch` to the Anthropic Messages API (model `AI_MODEL`, by default Claude Sonnet 5.5) and asks for an answer that follows a JSON schema; with `AI_PROVIDER=fake` it returns fixed valid content for development and tests (refused in production), and with no provider the features are hidden and the routes answer `AI_UNAVAILABLE`.

- **Language games** (children aged 3 to 6, language items): six types (picture choice, story questions, sequence, follow steps, say it, yes or no) with pictures from a fixed library of 64 keys. `LanguageGamesService.generate` checks that the plan is active, that the item suits the game type and that the center is under its daily limit (`AI_DAILY_LIMIT`, 40), calls the model at most twice until `validateGame` finds no problem, and saves a draft. Only an approved game reaches the child; approving archives the item's previous approved game and notifies the family (`game_ready`). Plays are recorded as attempts and never count as mastery.
- **How-to guides** (every activity, birth to three years): goal, materials, steps, easier and harder versions, success sign, safety and a one-line summary. `ActivityGuidesService.startJob` creates a `guide_jobs` row and runs two workers in the background that write guides one by one, update the progress and stop when the job is stopped or the platform limit (`AI_GUIDES_DAILY_LIMIT`, 300) is reached. A center approves, and may edit, its own copy (`center_guides`); families see only that copy, and its summary is the default explanation in the errors report.
- **Privacy:** only the activity text, its age stage and the game type (and the child's age in months for games) are sent; names, photos and birth dates never leave the server, and the specialist's note loses long numbers, e-mail addresses and links.

## 5.3 Client Implementation

### 5.3.1 Architecture

The client is organised feature-first: `assessment`, `auth`, `catalog`, `children`, `home`, `platform`, `profile` and `staff`, each with a data folder (repository and models) and a presentation folder (pages and widgets). The `core` folder holds the network client, the session, dependency injection, the theme, the localisation helpers and shared widgets. Every repository returns `Either<Failure, T>`; a generic `LoadCubit<T>` gives each screen the same loading, loaded and failed states with reload and quiet reload.

### 5.3.2 Session and Navigation

`SessionCubit` restores the session at start, signs in, signs in as a guest and signs out. The token is kept in secure storage. The shell shows a navigation rail on wide screens and a bottom bar on phones; the tabs depend on the role (centers, accounts and activities for the platform owner; children, staff and activities for staff; home and profile for a child account) and the selected tab is remembered on the device. A guest sees a banner with a sign-in button, and edit actions are hidden.

### 5.3.3 Forms and Sharing

Long forms use a stepper with an indexed stack so that each step keeps its state. `FocusKeeper` keeps the keyboard focus when the layout changes, `AutoDirection` sets the text direction from the first strong character so mixed Arabic and English text is readable, and form errors appear above the buttons. `ShareableCard` wraps any important card with copy, screenshot, download, send and print; the capture is an image of what is on screen, so Arabic prints correctly without PDF font work.

### 5.3.4 Password Field and Mascot

The password field is paired with the animated bear of the team's CS Gawda system, ported unchanged: a smiling bear that covers its eyes with its paws while the password is hidden and lifts one paw to peek when it is shown. It listens to the field's own focus node, so no extra focus widget is placed around the field. The sign-in screen shows a large bear under the brand; the change-password dialog shows a small one.

### 5.3.5 Activities Screens

The catalog page groups activities by domain and age stage, with search and domain chips. The platform owner can add, edit or delete one activity, switch a domain in or out of the assessment, export Excel or CSV, download a template and import a file. The import review page lists every row with its line number, errors and warnings, lets the owner fix or remove rows, shows only problem rows on request, and saves in "replace" or "merge" mode with a confirmation that states the count.

### 5.3.6 Assessment Screens

The entry page opens the running assessment or starts a new one. The overview shows the child's age, the totals and one card per domain with its status, progress and the "in a row" count (for example 3 of 10). The domain page lists the activities in order, grouped by age stage, with the next activity highlighted and later ones dimmed and locked; each row has "can do" and "cannot do" buttons (48 pixels, the minimum touch target) and an undo button on the last answer. A bar at the top shows the run of failures as ten segments. When a domain stops, a dialog explains why and returns to the overview. After finishing, the overview shows the activities the child could not do in a shareable card. The child's page lists the child's past assessments.

### 5.3.7 Errors Report and Weekly Plan Screens

When a domain stops, the domain page reloads the assessment and offers the next open domain; after the last one it offers to finish and opens the errors report. The report shows the assessed domains as steps at the top (name, number of errors, and a check mark with the count of chosen activities), the failed activities of the selected domain as tappable cards with a checkbox, "choose all / clear" per domain, and a bottom bar with the selection summary, "next domain" and "send to the weekly plan". Sending asks for confirmation and optional notes, then opens the new plan, which is a shareable card. The child's page lists the plans, and the child's home shows the active plan to the guardian. A "Powered by" link on the navigation rail, the sign-in screen and the profile page opens the development team page.

### 5.3.8 Weekly Plan Follow-Up Screens

The plan page is the same for both roles and adapts to who opens it. A progress card shows the week at home (done, not done, not marked) and the re-test (mastered, still practising, to re-test). Under each activity the guardian has two 48-pixel choices, "did it" and "did not" (tapping the chosen one again clears it); the specialist sees the guardian's mark as a badge and records "mastered" or "not yet", and the activities marked done and not yet re-tested are outlined. A mastered activity shows a check on the plan, in the domain table of the assessment and in the errors report, where it can no longer be chosen.

### 5.3.9 Cycle, Sessions and Dashboard Screens

The child's page has a cycle card: the child's age, a bar of eight weekly segments, the start of the cycle, the next assessment (days left or days late), the attendance, the reason a new assessment cannot start yet, the next sessions and the progress across assessments as bars, with what the child can do now in each domain. The guardian's home shows the week, the next session and the next assessment. A session sheet records attended, missed, cancelled or scheduled, moves the session with a date and time picker (with "move the following sessions too") and keeps notes; on the day itself quick buttons record attended or missed. The Sessions tab shows one week (Saturday to Friday) with filters and counts, as columns on wide screens and a list on phones. The Dashboard tab follows the team's ERP reports: a strip of KPI tiles, then cards in a grid of one, two or three columns; "Arrange" opens a sheet where the cards are dragged into order and switched on or off, as in the layout screen of CS Gawda. The assessment entry page explains a lock (due day, or the age range) and lets a center admin start early with a reason.

### 5.3.10 Notifications, Activity Log, Search and Shortcuts

A bell in the top bar shows the unread count, refreshed every minute while the application is open (a counter keeps one timer when the bell is rebuilt for another screen width); its page lists the notifications in words and opens the plan or the child. Center admins open the activity log from the top bar (from the Profile page on phones), with filter chips and "load more"; every action code has a label in both languages. The child's page has a "History" action. A search page finds children through the server's Arabic-insensitive search and, for admins, specialists. From CS Gawda the client also takes a keyboard scope placed above the navigator (Enter moves to the next field of a dialog and confirms it in the last one; Esc leaves a field, then closes the page) and draft controllers that keep what was typed in the create forms when they are left without saving. From the ERP it takes a one-line tip at the top of each section, which can be hidden and brought back from the Profile page.

### 5.3.11 Localisation and Theme

All 806 interface texts live in one Python source file that generates the Arabic and English resource files and checks that every key exists in both languages, that no key is unused, and that every text with placeholders is called with the right number of arguments. Colours come from theme tokens; light and dark themes are available and the user's choice is saved on the account.

### 5.3.12 AI Screens

The weekly plan of a child aged 3 to 6 shows a games card for each eligible item: the specialist chooses a game type, waits for the draft, reviews it on a page that shows exactly what the child will see, edits it and approves or deletes it. The child's home shows approved games; the player records each attempt. For guides, a job panel shows the progress of a background run with a stop button, each activity shows its guide with approve, edit and withdraw actions, and the family sees the approved guide inside the weekly plan.

## 5.4 Security Measures

TABLE: Security measures
| Threat | Measure |
|---|---|
| Password guessing | bcrypt, lock after five failures for ten minutes, throttling of sign-in (20 per 15 minutes per address) |
| Account enumeration | Same answer for unknown user, wrong password, locked and disabled |
| Stolen token | Short token content, server sessions with expiry, remote sign-out, device limit |
| Privilege escalation | Role and center reloaded from the database on every request; guards on every route |
| Cross-center access | 404 for other centers; composite foreign keys in the database |
| Guest misuse | Server refuses every change from a guest account |
| Malicious files | Type checked from bytes, size limits, row limits, no file executed; spreadsheet formula injection neutralised on export |
| Secrets in the repository | Configuration only in environment variables; the licensed activity file in a git-ignored folder |
| Tampering with history | Append-only audit log enforced by a database trigger |
| A guardian changing another plan | Home marks accepted only from the child account that owns the plan, and only on the active plan |
| Lost or doubled updates | Row locks on plan items, assessment items and sessions; notifications written in the event's transaction |
| Bypassing the cycle | The start lock is checked on the server; an early start needs an admin and a reason, and is audited |
| Over-sharing with families | Session notes and the activity log are never sent to the child account |
| Wrong or harmful AI output | Schema-constrained answers, a validator before saving, drafts reviewed and approved by a person; families see only approved content |
| AI cost and data leaks | Daily limits per center and for the platform; no names, photos or birth dates sent; the API key lives in an environment variable on the server only |

## 5.5 Deployment

The system runs on an Oracle Cloud virtual machine (Ubuntu, ARM64) with Docker Compose (`deploy/oracle`). Three containers make up Trisomy: `portage-db` (PostgreSQL 16 on an internal network, with its own volume), `portage-api` (the NestJS server on Node 22, port 5000, with a volume for photos) and `portage-web` (Caddy serving the Flutter web build). The machine's existing Caddy server, shared with another project, terminates HTTPS, adds HSTS, limits request bodies to 6 MB and sends `/api/*` to the API and everything else to the web container. The public address is `https://portage.80-225-67-203.sslip.io`. Secrets (database password, JWT secret, owner password, AI key) live in a `.env` file on the server and never in Git. For development the same stack runs locally: PostgreSQL on host port 5433, the API on 5000 and the web application on 8090.

## 5.6 API Overview

The API has 97 routes under `/api` in 15 controllers: auth (8), profile and account photos (6), children (11), staff (11), platform (8), catalog (8), assessments (10), weekly plans (5), cycles, sessions and dashboard (6), notifications (2), activity log (2), development team (5), language games (7), activity guides (7) and health (1). Appendix A lists every route; `docs/openapi.yaml` describes them for tools.
