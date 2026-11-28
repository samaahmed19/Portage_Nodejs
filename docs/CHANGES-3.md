# CHANGES-3: Feature 3, errors report and weekly plan (+ Powered by)

Branch `phase-3-errors-report` in both repos, built on top of `phase-2-assessment`.

## What was built

### Assessment flow
- When a domain stops (ten "cannot do" in a row) or is completed, the app offers to **go straight to the next open domain**
  (or back to the domains). After the last domain it offers to **finish the assessment and open the errors report**.
  Finishing from the overview also opens the report.

### Errors report
- One section per assessed domain (the five Part 1 domains), shown as **steps at the top**: domain name, number of errors,
  and a check mark with the count once activities are chosen in it.
- The selected domain lists the activities the child could not do, each with a **checkbox** (the whole card is tappable),
  its number and age stage; "choose all / clear" per domain; "next domain" at the bottom.
- The bottom bar shows "N activities from M domains" and **Send to the weekly plan** (1 to 20 activities, any domains;
  the hint says that a week is usually two activities from one domain and one from another).
- Sending asks for confirmation (with optional notes for the family) and opens the new plan.
- Read-only for guests and for staff who may not manage the child; before finishing, the report explains that a plan
  needs a finished assessment.

### Weekly plan
- `weekly_plans` + `weekly_plan_items` (copies of the failed items, so later catalog edits never change a plan).
- One **active** plan per child; a new plan archives the previous one (history kept).
- Plan page: child, week, prepared by, activities grouped by domain, notes; copy / screenshot / download / send / print.
- The child's page lists the plans (this week first); the **guardian sees this week's plan on the child's home**.
- The showcase center has a sample plan for the finished sample assessment (guests can open it).

### Powered by
- "POWERED BY · Development team" under the navigation rail, at the bottom of sign-in and of the profile page;
  it opens the team page (supervisors and the eight students).

### Not done in this round
- **Bear:** the CS Gawda Flutter repository (`mennabahgat06/CSGawdaSystem-Flutter`) is still not reachable from this session,
  so its bear could not be copied; the current bear is unchanged.

## Files
Backend: `migrations/0003_weekly_plans.sql`; `src/common/portage/plan-rules.ts`; `src/weekly-plans/*`; `src/app.module.ts`;
`src/common/errors/app-error.ts` (PLAN_ITEMS_INVALID); `src/bootstrap/showcase.service.ts`; `test/unit/plan.test.ts`;
`test/e2e/assessment.e2e-spec.ts`; `docs/openapi.yaml` (66 routes), `docs/API.md`.

Flutter: `lib/features/assessment/presentation/errors_report_page.dart`, `domain_assessment_page.dart`, `assessment_overview_page.dart`;
`lib/features/weekly_plan/**`; `lib/features/about/dev_team_page.dart`; `lib/features/home/child_home_page.dart`;
`lib/features/children/presentation/child_details_page.dart`; shell, sign-in and profile (Powered by); `tool/l10n/strings.py` (397 keys),
`tool/l10n/gen.py` (now refuses duplicate keys).

## Migration
`0003_weekly_plans` (new tables only; nothing existing changes). Applied automatically at start.

## How to try
1. As a specialist, open a child, start or continue the assessment, answer a domain until it stops: choose "Go to the next domain".
2. After the last domain choose "Finish and open the report".
3. In the report, open domains from the steps, tick activities, "Send to the weekly plan".
4. Sign in as the child (guardian): the plan is on the home page. Or explore as a guest: the finished sample child has a plan.

## Verification status (honest)
| Item | Status |
|---|---|
| Migration 0003 | **Run on PostgreSQL 16**: tables, one active plan per child, composite FK refusing another center, the create/archive SQL of the service |
| Plan selection rules | **Unit tests run: 30/30 pass** (6 new) |
| NestJS code | Type-checked with stub types only; not built here (built and run by the team on Ubuntu for phase 2) |
| e2e weekly-plan case | **Written, not run** |
| Flutter | **Not built here** (no SDK). Checked: brackets, imports, packages, l10n (397 keys, no duplicates, argument counts) |
| Bear like CS Gawda | **Not done**: source not accessible |

## Known limits
- The family cannot tick activities as practised yet (follow-up during the week is the next step).
- No push notification when a new plan is sent.
- A plan is made from a finished assessment only.

## Viva Q&A (new)
- *Why copy the activities into the plan?* So a later catalog edit never changes what the family was asked to practise.
- *Why one active plan per child?* The family sees one clear plan for the week; older plans stay in the history.
- *Why at most 20 activities?* A home plan must stay small enough to practise; the usual week is about three.
