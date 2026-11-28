# CHANGES-6: features taken from the team's other systems (CS Gawda, SalesERP)

Branch `phase-6-from-references` in both repos, built on top of `phase-5-cycles`.
Docs round (requested after this phase): PROJECT-TRUTH, the book (chapters 1-7, 7 new figures, 9 updated), a separate file for Chapters Two and Three, the study file, the viva bank (358 questions), the HTML pages and the defense deck are updated for phases 4, 5 and 6.

## What was taken, from where, and what changed on the way
| Feature | Source | In Portage |
|---|---|---|
| Password bear | CS Gawda `update-2026-11-21`, `core/widgets/password_mascot.dart` | Copied unchanged (smiling bear, paws cover the eyes, one paw lifts to peek). Added only `showMascot` / `mascot()` for the sign-in layout; the password field passes its own FocusNode, as Gawda's `AppPasswordField` does |
| Notifications bell | CS Gawda `notifications` (alerts bell + watcher) | Server-side notifications written in the event's transaction; merged while unread; bell with a badge in the top bar, checked every minute; a notifications page; tap opens the plan or the child. No sound / desktop toast (those need packages) |
| Activity log | ERP `audit_panel` + `audit_labels`, Gawda `history` | Center log for center admins / platform owner (filters by area, 50 per page, "load more"), and a child's history on the child page; every action code in words (Arabic / English) |
| Search everywhere | Gawda `search_view` | One search page over children (server search: name, username, phone; Arabic spelling variants match) and, for admins, specialists |
| Enter / Esc | Gawda `enter_submit_scope.dart` | Enter moves to the next field of a dialog and presses its main button in the last field; Esc leaves a field, then closes the page. Undo / redo not taken (Portage has none) |
| Form drafts | Gawda `draft_controller.dart` | Create-child and create-specialist forms keep what was typed when left without saving (never the password); cleared after a save; memory only |
| Section tips | ERP `guide/tab_hint.dart` | One line at the top of Dashboard, Children, Sessions, Specialists, Activities and the guardian's home; close hides all; a switch on the Profile page brings them back |
| Dashboard cards and "Arrange" | ERP reports dashboard, Gawda `ui_layout` | Done in phase 5 |

Not taken (need a new package, team approval first): WhatsApp / e-mail buttons (`url_launcher`), notification sounds
(`audioplayers`), desktop toasts (`local_notifier`), push while the app is closed (Firebase), face login, offline mode.

## Notifications
| kind | to | when |
|---|---|---|
| plan_created | the child account | the specialist sends a weekly plan |
| home_marked | the child's specialist | the guardian marks an activity (merged per plan while unread) |
| item_mastered | the child account | the specialist confirms a mastered activity |
| session_moved / session_cancelled | the child account | a session is moved or cancelled |

## Files
Backend: `migrations/0006_notifications.sql`; `src/notifications/*` (new, global); `src/activity-log/*` (new);
`src/weekly-plans/weekly-plans.service.ts`, `src/cycles/cycles.service.ts` (notify); `src/app.module.ts`;
`test/e2e/assessment.e2e-spec.ts` (+1); `docs/openapi.yaml` (78 routes); `docs/API.md`.

Flutter: `lib/core/widgets/password_mascot.dart`, `password_field.dart`, `keyboard_scope.dart`, `draft_controller.dart`,
`section_hint.dart` (new or replaced); `lib/features/notifications/**`, `lib/features/activity_log/**`,
`lib/features/search/**` (new); `lib/core/shell/app_shell.dart`; `lib/app.dart`; `lib/core/di/locator.dart`;
children / staff / catalog / schedule / dashboard / profile / child home / child details pages; `tool/l10n/strings.py` (600 keys).

## Migration
`0006_notifications`: table `notifications` (composite FK to the recipient in its center; one unread row per
recipient + kind + thing) and an index on `audit_logs (center_id, actor_id, created_at)`. Applied at start.

## Verification status (honest)
| Item | Status |
|---|---|
| Migration 0006 | **Run on PostgreSQL 16** after 0001-0005 |
| Notification merge | **Run**: two marks give one row with count 2; after reading, a new row is created |
| New queries (notifications, activity log) | **Prepared** against the migrated schema |
| Unit tests | **38/38 pass** (no new pure rules in this phase) |
| e2e notifications + log case | **Written, not run** |
| NestJS build | Not built here (packages not installed in this environment) |
| Flutter | **Not built or analysed here** (no SDK). Checked: brackets, imports, packages, l10n (600 keys, all used, argument counts) |

## Known limits
- The bell checks every minute while the app is open; nothing arrives while it is closed (no push service).
- Drafts are kept in memory only (a refresh clears them), as in CS Gawda.
- The center log hides the platform owner's and the hidden backup admin's own actions from the center admins.

## Security and privacy note
Notifications carry ids, a child's name, counts and dates only. Each account reads and clears only its own
notifications. The activity log is for center admins (their center) and the platform owner; a child's history is for
the staff who manage that child; IP addresses appear only in the center log.
