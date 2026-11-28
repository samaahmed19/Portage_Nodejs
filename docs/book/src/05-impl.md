# Chapter Five | Implementation

## 5.1 Project Structure and Size

The project lives in two Git repositories that always carry branches with the same name, one branch per increment (`phase-0-reference`, `phase-1-auth`, `phase-2-assessment`). Nobody pushes to the main branch directly; each increment is reviewed and merged by the team. Every increment ships a change log (`docs/CHANGES-N.md`) that states what was built, which files changed, the database migration, how to try it, the status of each item and the known limits.

TABLE: Size of the code base (generated files excluded)
| Item | Count |
|---|---|
| Server TypeScript files in `src` / lines | 64 / 5,391 |
| Server controllers / routes | 10 (in 9 files) / 66 |
| Stable error codes | 29 |
| SQL migrations / tables | 3 / 13 |
| Server tests | 3 unit test files with 30 tests; 2 end-to-end specifications |
| Client Dart files in `lib` / lines | 76 / 8,061 |
| Client feature modules | 10 |
| Client pages | 24 pages and 2 dialogs |
| Interface texts (each in Arabic and English) | 397 |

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

### 5.2.9 Errors and Audit

`AllExceptionsFilter` turns every error into `{ statusCode, code, message, fields }`. The 29 codes are stable and translated by the client; the server's English message is never shown to users. Database errors are mapped as well (a duplicate value becomes 409 with the field name). The audit table is append-only: a trigger refuses updates and deletes.

## 5.3 Client Implementation

### 5.3.1 Architecture

The client is organised feature-first: `assessment`, `auth`, `catalog`, `children`, `home`, `platform`, `profile` and `staff`, each with a data folder (repository and models) and a presentation folder (pages and widgets). The `core` folder holds the network client, the session, dependency injection, the theme, the localisation helpers and shared widgets. Every repository returns `Either<Failure, T>`; a generic `LoadCubit<T>` gives each screen the same loading, loaded and failed states with reload and quiet reload.

### 5.3.2 Session and Navigation

`SessionCubit` restores the session at start, signs in, signs in as a guest and signs out. The token is kept in secure storage. The shell shows a navigation rail on wide screens and a bottom bar on phones; the tabs depend on the role (centers, accounts and activities for the platform owner; children, staff and activities for staff; home and profile for a child account) and the selected tab is remembered on the device. A guest sees a banner with a sign-in button, and edit actions are hidden.

### 5.3.3 Forms and Sharing

Long forms use a stepper with an indexed stack so that each step keeps its state. `FocusKeeper` keeps the keyboard focus when the layout changes, `AutoDirection` sets the text direction from the first strong character so mixed Arabic and English text is readable, and form errors appear above the buttons. `ShareableCard` wraps any important card with copy, screenshot, download, send and print; the capture is an image of what is on screen, so Arabic prints correctly without PDF font work.

### 5.3.4 Password Field and Mascot

The password field is paired with an animated bear, ported from the team's earlier project: it follows the text as the user types, covers its eyes while the password is hidden and peeks when it is shown. The sign-in screen shows a large bear under the brand; the change-password dialog shows a small one.

### 5.3.5 Activities Screens

The catalog page groups activities by domain and age stage, with search and domain chips. The platform owner can add, edit or delete one activity, switch a domain in or out of the assessment, export Excel or CSV, download a template and import a file. The import review page lists every row with its line number, errors and warnings, lets the owner fix or remove rows, shows only problem rows on request, and saves in "replace" or "merge" mode with a confirmation that states the count.

### 5.3.6 Assessment Screens

The entry page opens the running assessment or starts a new one. The overview shows the child's age, the totals and one card per domain with its status, progress and the "in a row" count (for example 3 of 10). The domain page lists the activities in order, grouped by age stage, with the next activity highlighted and later ones dimmed and locked; each row has "can do" and "cannot do" buttons (48 pixels, the minimum touch target) and an undo button on the last answer. A bar at the top shows the run of failures as ten segments. When a domain stops, a dialog explains why and returns to the overview. After finishing, the overview shows the activities the child could not do in a shareable card. The child's page lists the child's past assessments.

### 5.3.7 Errors Report and Weekly Plan Screens

When a domain stops, the domain page reloads the assessment and offers the next open domain; after the last one it offers to finish and opens the errors report. The report shows the assessed domains as steps at the top (name, number of errors, and a check mark with the count of chosen activities), the failed activities of the selected domain as tappable cards with a checkbox, "choose all / clear" per domain, and a bottom bar with the selection summary, "next domain" and "send to the weekly plan". Sending asks for confirmation and optional notes, then opens the new plan, which is a shareable card. The child's page lists the plans, and the child's home shows the active plan to the guardian. A "Powered by" link on the navigation rail, the sign-in screen and the profile page opens the development team page.

### 5.3.8 Localisation and Theme

All 397 interface texts live in one Python source file that generates the Arabic and English resource files and checks that every key exists in both languages, that no key is unused, and that every text with placeholders is called with the right number of arguments. Colours come from theme tokens; light and dark themes are available and the user's choice is saved on the account.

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

## 5.5 Deployment

The system has been run on a developer machine: PostgreSQL 16 in a Docker container on host port 5433, the API on port 5000 and the Flutter web application on port 8090. The ports were chosen after the first real run, where another project's database was already using port 5432. A setup script creates the local configuration with random secrets and copies the activity file into the git-ignored folder. Production hosting is still open: a container platform with a managed PostgreSQL database is the recommended option for the demonstration.

## 5.6 API Overview

The API has 66 routes under `/api`, grouped in auth (8), profile and account photos (6), children (11), staff (11), platform (8), catalog (10), assessments (8), weekly plans (3) and health (1). Appendix A lists every route with its access rule. An OpenAPI description is generated from the controllers and kept in the repository.
