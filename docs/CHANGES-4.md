# CHANGES-4: Feature 4, following the weekly plan

Branch `phase-4-weekly-plan` in both repos, built on top of `phase-3-errors-report`.
Per the team's instruction, the book, study file, viva, site pages, slides and PROJECT-TRUTH are **not** updated in this
round; they will be synced with everything changed since phase 3 when asked.

## What was built

### One plan, two views
- The specialist's account and the guardian's (child) account open the **same plan with the same activities**.
  The plan page shows a progress card ("At home this week": done / not done / not marked; "Re-test at the center":
  mastered / still practising / to re-test), then the activities by domain.

### The guardian during the week
- Under each activity of the **active** plan: **Did it** / **Did not** (48 px segmented choice; tapping the chosen one again
  clears it). The guardian can mark it from the child's home page or from the plan page.
- An archived plan (replaced by a newer one) is read-only for the guardian; the server answers 409 `PLAN_ARCHIVED`.

### The specialist in the next session
- Each activity shows the guardian's mark; activities marked "done" and not re-tested yet are **highlighted** ("To re-test").
- The specialist records the re-test: **Mastered** / **Not yet** (tap again to clear).
- **Mastered**: the activity leaves the errors. On the assessment it shows a **check** ("Mastered") next to the activity,
  the errors report shows it with a check and it can no longer be chosen for a new plan, and the overview counts it.
- **Not yet**: nothing changes on the assessment; the activity stays an error until a later re-test confirms it.
- The re-test also works on archived plans (the re-test may come after the next plan was made).
- The child's page lists each plan with "N to re-test" and "N mastered".

### Data design
- The assessment item keeps `result = 'fail'`: the session's history and the stop rule do not change.
  Mastery is a separate fact on the item (`mastered_at`, `mastered_by`, `mastered_plan_id`).
- Clearing a re-test (or "Not yet") removes a mastery **only if this plan set it**, so a mastery confirmed through
  another plan is never undone by mistake.
- Plan item and assessment item are locked (`FOR UPDATE`) during a change; every change is written to the audit log.

## Files
Backend: `migrations/0004_weekly_plan_follow_up.sql`; `src/common/portage/plan-rules.ts` (`planProgress`, `parseHomeStatus`,
`parseCheckResult`, `masteryChange`); `src/weekly-plans/*` (2 routes, progress, follow-up fields);
`src/assessments/assessments.service.ts` (`masteredAt`, `mastered` counts, errors report); `src/common/errors/app-error.ts`
(`PLAN_ARCHIVED`, 30 codes); `src/bootstrap/showcase.service.ts` (sample follow-up); `test/unit/plan.test.ts` (+3);
`test/e2e/assessment.e2e-spec.ts` (+1); `docs/openapi.yaml` (68 routes); `docs/API.md`.

Flutter: `lib/features/weekly_plan/data/weekly_plan_repository.dart` (`PlanProgress`, follow-up fields, `markHome`, `check`);
`lib/features/weekly_plan/presentation/weekly_plan_page.dart` (`WeeklyPlanFollowUp`, `PlanProgressCard`, rows with choices);
`lib/features/weekly_plan/presentation/plan_badges.dart` (new); `lib/features/assessment/data/assessment_repository.dart`;
`errors_report_page.dart`, `domain_assessment_page.dart`, `assessment_overview_page.dart`; `lib/core/errors/error_text.dart`;
`tool/l10n/strings.py` (416 keys).

## Migration
`0004_weekly_plan_follow_up`: new nullable columns on `weekly_plan_items` and `assessment_items`, two consistency checks,
one partial index. Nothing existing changes. Applied automatically at start.

## How to try
1. Specialist: finish an assessment, send activities to the weekly plan (Feature 3).
2. Sign in as the child (guardian): on the home page mark "Did it" / "Did not" for each activity.
3. Specialist: open the child's page, open the plan: the "done" activities are highlighted; choose "Mastered" or "Not yet".
4. Open the assessment: the mastered activity shows "Mastered"; in the errors report it has a check and cannot be chosen.
5. Guest: the sample child's plan shows one mastered activity, one waiting for the re-test and one not done.

## Verification status (honest)
| Item | Status |
|---|---|
| Migration 0004 | **Run on PostgreSQL 16** with 0001-0003; the new queries of the service were prepared against the schema |
| Follow-up rules | **Unit tests run: 33/33 pass** (3 new) |
| NestJS code | Not built here (packages not installed in this environment); new files checked for type errors other than missing packages |
| e2e follow-up case | **Written, not run** |
| Flutter | **Not built or analysed here** (no SDK). Checked: brackets, imports, packages (`tool/check_dart.py`), l10n (416 keys, all used) |

## Known limits
- No notification to the specialist when the guardian marks, or to the guardian when the specialist confirms.
- The guardian marks once per activity for the week (no per-day log).
- A plan is still made from a finished assessment; re-assessing a whole domain later is a separate assessment.

## Security and privacy note
Plan marks are part of a child's development record. Only the child account of that plan can mark home status; only the
child's specialist, the center admins and the platform owner can record a re-test; other centers get 404. Every change is
audited with who and when.

## Viva Q&A (new)
- *Why keep `result = 'fail'` when the child masters the activity?* The assessment records what happened in that session and
  the stop rule depends on it; mastery is a later fact with its own date and author.
- *Why can the guardian mark only the active plan?* The newest plan is the one the family works on; older plans are history.
- *Why does "Not yet" not change the assessment?* The activity stays an error until the specialist confirms it.
