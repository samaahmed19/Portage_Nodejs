# CHANGES-5: Feature 5, the assessment cycle, weekly sessions, locks and dashboard

Branch `phase-5-cycles` in both repos, built on top of `phase-4-weekly-plan`.
The book, study file, viva, site, slides and PROJECT-TRUTH are still **not** updated (team instruction); they will be
synced with everything since phase 3 when asked.

## The agreed scenario (implemented)
| Item | Rule |
|---|---|
| Ages | 2 months to 3 years (Part 1) |
| Assessment cycle | first assessment on entry, then every two months |
| Sessions | one a week |
| Cycle length | 8 weeks = 8 sessions; the 8th session is the day the next assessment is due |

## What was built

### Cycle and sessions
- Finishing an assessment opens the cycle: **8 weekly sessions** are created (the first one 7 days later, same time;
  session 8 = "Assessment day").
- A session can be recorded as **attended / missed / cancelled** (or back to scheduled), **moved** to another day and time
  (optionally moving the following sessions too, to keep one a week), and given **notes** (staff only; the guardian does
  not see them). A session cannot be marked attended or missed before its day.
- For an assessment finished before this version, the child's page offers "Create this cycle's sessions".

### Locks
- **Age lock:** no assessment under 2 months or above 36 months (`CHILD_TOO_YOUNG`, `CHILD_TOO_OLD`).
- **Cycle lock:** the next assessment opens one week before its due day (the 8th session). Before that the server
  answers `ASSESSMENT_NOT_DUE` with the due day. A **center admin** (or the platform owner) can start early **with a
  reason**, which is audited and kept on the assessment; a specialist cannot.
- Existing locks stay: one open assessment per child (now also serialised on the child row), a finished assessment is read-only.

### Child page (staff)
- "Cycle n" card: age today, **week n of 8** bar, cycle start, next assessment date (days left / days late), attendance,
  the lock reason when a new assessment cannot start, the next sessions (tap to record / move / annotate; quick
  attended / missed buttons on the day), and **progress across assessments** (bars per cycle: can do, mastered since)
  plus what the child can do now in each domain.

### Guardian (child account home)
- Week n of 8, the next session day and time, the next assessment date, and the domain progress.

### Sessions page (staff, new tab)
- One week at a time (Saturday to Friday), previous / next / this week, filter chips (all, to record, scheduled,
  attended, missed) with counts; days as columns on wide screens, a list by day on phones.

### Dashboard (staff and platform owner, new first tab)
- Ported from the ERP reports dashboard: a strip of **KPI tiles** (children, sessions today, assessments due / late,
  sessions to record, attendance 8 weeks, done at home + to re-test, mastered in 30 days, first assessment needed),
  then **cards in a responsive grid** (1 / 2 / 3 columns): today's sessions, next 7 days, assessments due, plans to
  re-test, needs attention (2+ missed in 4 weeks, never assessed), sessions per week (attended / missed, 8 weeks),
  mastered per week, and domains (share of activities the children can do in their latest assessments).
- **Arrange** (as in the team's layout screens): drag cards into order and switch any card off; saved on the
  account (`users.dashboard_layout`), so it follows the person to any device. "Default" restores the original layout.
- Scope: a specialist sees their own children, a center admin the center (with a specialist filter), the platform
  owner every center.

### Guest
- The finished sample child's cycle is moved three weeks back: sessions 1-2 attended, 3 missed, the rest scheduled,
  so the cycle, attendance, sessions page and dashboard show data.

## Files
Backend: `migrations/0005_cycles_sessions_dashboard.sql`; `src/common/portage/cycle-rules.ts`; `src/cycles/*` (new module:
cycle, sessions, dashboard, layout); `src/assessments/*` (start locks, early start with reason, sessions on finish);
`src/bootstrap/showcase.service.ts`; `src/app.module.ts`; `src/common/errors/app-error.ts` (34 codes);
`test/unit/cycle.test.ts` (5 new); `test/e2e/assessment.e2e-spec.ts` (+1); `docs/openapi.yaml` (74 routes); `docs/API.md`.

Flutter: `lib/features/cycles/**` (repository, dashboard, sessions page, child cycle card, session widgets);
`lib/core/widgets/dashboard_widgets.dart` (KPI tile/strip, card grid, trend bars, share bars); `lib/core/shell/app_shell.dart`
(Dashboard and Sessions tabs); `lib/features/assessment/assessment_entry_page.dart` (lock screens, early start);
`assessment_repository.dart`; `child_details_page.dart`; `child_home_page.dart`; `lib/core/di/locator.dart`;
`lib/core/errors/error_text.dart`; `tool/l10n/strings.py` (515 keys).

## Migration
`0005_cycles_sessions_dashboard`: new table `therapy_sessions` (tenant composite FKs, indexes leading with `center_id`),
`assessments.early_reason`, `users.dashboard_layout`. Applied automatically at start. Assessments finished earlier get
their sessions from the child's page ("Create this cycle's sessions").

## How to try
1. Specialist: finish an assessment. Open the child: "Cycle 1", week 1 of 8, 8 sessions.
2. Try to start a new assessment: the lock screen shows the due day. As the center admin: "Start before the due day"
   with a reason.
3. Sessions tab: move a session (with "move the following sessions too"), add notes; on its day mark attended / missed.
4. Dashboard tab: the numbers and cards; "Arrange" to reorder or hide cards, then sign in on another device: same layout.
5. Guardian (child account): home shows the week of the cycle and the next session.
6. Guest: the sample child has a running cycle with history.

## Verification status (honest)
| Item | Status |
|---|---|
| Migration 0005 | **Run on PostgreSQL 16** after 0001-0004 |
| SQL of the cycles module | **All 22 queries prepared** against the migrated schema (syntax, columns, types) |
| Cycle rules | **Unit tests run: 38/38 pass** (5 new) |
| NestJS code | Not built here (packages not installed in this environment) |
| e2e cycle case | **Written, not run** |
| Flutter | **Not built or analysed here** (no SDK). Checked: brackets, imports, packages, l10n (515 keys, all used, argument counts) |

## Known limits
- Day boundaries ("today", weeks) are computed in UTC on the server; Egypt is UTC+2, so a session at 00:00-02:00
  local time is counted on the previous day.
- No reminders / notifications for sessions yet.
- One session a week and 8 weeks are fixed in code (`cycle-rules.ts`), not per center.
- The progress chart counts activities, not the age equivalent.

## Security and privacy note
Sessions and attendance are part of a child's record. Lists are scoped on the server (own children / center / platform);
another center's session is 404; session notes are hidden from the child account; every change (record, move, early
start with its reason, generate) is audited.

## Viva Q&A (new)
- *Why is the 8th session the assessment day?* 8 weeks = 8 sessions; the cycle closes with the next assessment.
- *Why can only an admin start early?* The cycle is the method's rhythm; an exception needs a responsible person and a reason.
- *Why store the dashboard layout on the server?* So it follows the account to any device, as in the team's other systems.
