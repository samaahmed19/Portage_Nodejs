# CHANGES-2: Feature 2, Portage assessment (+ guest mode, activities management, password bear)

Branch `phase-2-assessment` in both repos (built on top of `phase-1-auth`).

## What was built

### Portage activities catalog
- 6 domains: infant stimulation, social, language, self-help, cognitive, motor. Infant stimulation is imported but **not part of the
  assessment** by default (switch per domain, platform owner).
- One global list (the Portage book is the same for every center): domain, number, age stage as written in the book, age from/to
  in months, Arabic text, optional English text, notes. Deleting is soft, so old assessments keep their copy.
- **Import** Excel (.xlsx), CSV, or PDF → a **review screen** before anything is saved: every row with its errors
  (unknown domain, empty text, unreadable age, repeated number) and warnings (number generated, same text as another line, has a note).
  Rows can be fixed or removed, then saved as **replace all** or **add and update**.
  - Arabic headers and domain names are recognised ("المجال", "الاجتماعي", ...); age stages like "صفر - 1", "1 - 2", "تحت ستة أسابيع",
    "ستة أسابيع فأكثر" become month ranges; a stage written once applies to the rows under it.
  - The center's file (570 rows) imports with no errors; up to 36 months it gives social 51, language 55, self-help 52, cognitive 40, motor 79.
- **Export** Excel or CSV (the same layout as the import, so it round-trips) and an **empty template**.
- **Add / edit / delete** one activity; inserting a number that exists shifts the rest down.
- The licensed file is **not in git**: `seed-private/portage_activities.csv` (git-ignored) is imported once when the catalog is empty.

### Assessment
- Started from the child's page (or right after creating the child). It takes a **frozen copy** of every activity of the included
  domains from month 0 up to the child's age, **capped at 36 months (Part 1)** (`PORTAGE_MAX_MONTHS`).
- Each domain is a separate table, in book order. The specialist marks **can do / cannot do** for the next activity (the next one is
  highlighted; later ones are locked). An earlier answer can be changed; the last answer can be undone.
- **10 "cannot do" in a row stop the domain** (`ASSESSMENT_STOP_AFTER`), whatever the total; the app says so and **leaves the domain page**.
  Domains are independent. Changing an earlier answer re-evaluates the domain (it can reopen).
- Overview: progress per domain, the "in a row" meter (x/10), finish (only when every domain is stopped or completed; then locked),
  cancel. After finishing: the list of activities the child could not do, grouped by domain, with copy / screenshot / download / send / print.
- One open assessment per child (database unique index); the child's page lists past assessments.

### Guest mode
- "Explore as a guest" on the sign-in screen opens a read-only **showcase center** with sample children
  (a finished assessment, one in progress, one not started). Guests see a banner and a "Sign in" button; every change is refused
  by the server (`GUEST_READ_ONLY`), and the app hides the edit actions. `GUEST_ENABLED=false` turns it off.

### Password bear
- The same bear as the team's earlier apps (SalesERP / CS Gawda): follows the typing, covers its eyes while the password is hidden,
  peeks when it is shown. On the sign-in screen and the change-password dialog.

## Files
Backend: `migrations/0002_catalog_assessment_guest.sql`; `src/common/portage/{csv,xlsx,catalog-rules,assessment-rules}.ts`;
`src/catalog/*`; `src/assessments/*`; `src/bootstrap/showcase.*`; changes in `src/auth/*`, `src/common/auth/*`, `src/common/errors/app-error.ts`,
`src/config/env.ts`, `src/bootstrap/seed.service.ts`, `src/app.module.ts`; `test/unit/portage.test.ts`; `test/e2e/assessment.e2e-spec.ts`;
`docs/API.md`, `docs/openapi.yaml` (63 routes), `.env.example`, `README.md`.

Flutter: `lib/core/widgets/password_mascot.dart` (bear), `password_field.dart`; `lib/core/share/file_open*.dart` (pick a file);
`lib/features/catalog/**` (list, add/edit dialog, import review); `lib/features/assessment/**` (entry, overview, domain table, history);
`lib/core/shell/app_shell.dart` (Activities tab, guest banner); session guest sign-in; `tool/l10n/strings.py` (+ ~120 keys, AR/EN).

## Migration
`0002_catalog_assessment_guest`: `users.is_guest`; `portage_domains` (seeded), `portage_activities`, `assessments`,
`assessment_domains`, `assessment_items`. Applied automatically at start.

## How to try
1. Copy the activities CSV to `seed-private\portage_activities.csv` in the backend folder, then start the backend (it imports it once).
2. Sign in as a specialist → a child → "Start or continue the assessment" → open a domain → answer.
   Answer "cannot do" 10 times in a row to see the domain stop.
3. Sign in as the platform owner → Activities → import / export / add / edit / delete.
4. Sign out → "Explore as a guest".

## Verification status (honest)
| Item | Status |
|---|---|
| Migration 0002 | **Run on PostgreSQL 16**: applied cleanly with constraints (one open assessment per child, guest cannot be admin, unique number per domain among non-deleted) |
| CSV / XLSX / age parsing / stop rule logic | **Unit tests run: 24/24 pass**, including the real 570-row file. XLSX writer output opened by openpyxl |
| NestJS code | **Type-checked with stub types only** (npm registry blocked here). Not built or run |
| e2e `test/e2e/assessment.e2e-spec.ts` | **Written, not run** |
| Flutter | **Not built** (no Flutter SDK here). Checked: brackets, imports, packages vs pubspec, l10n (352 keys, AR + EN, all used) |
| Flutter ↔ API routes | Cross-checked: every path the app calls exists in the API |
| PDF import | **Not available** until `pdfjs-dist` is approved and installed; the server answers `PDF_NOT_AVAILABLE` |
| File picking (import) | **Web only** for now; mobile/desktop need `file_selector` (awaiting approval) |

## Known limits
- PDF reading is a best guess even when installed: always review rows against the book.
- Above 36 months (Part 2, with AI) is not built; activities above 36 months are stored but not assessed.
- The full errors report and the home plan are Feature 3.
- **Licence**: the Portage activities are copyrighted; keep the file out of public repos and confirm the center's right to use it.

## Viva Q&A
- *Why freeze a copy of the activities per assessment?* So editing or deleting an activity later never changes a finished assessment.
- *How is "10 in a row" enforced?* On the server, in one transaction with a row lock (`FOR UPDATE`) on the assessment; answers must be in order,
  so the run of failures is always the tail of the answered list. The app only displays it.
- *Why is the catalog global while everything else has `center_id`?* It is the published book, the same for every center; only the platform owner edits it.
- *How is the guest kept read-only?* The server's auth guard refuses every non-GET request from a guest account (except sign-out), whatever the app shows.
