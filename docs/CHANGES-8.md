# CHANGES-8: roles, the assessment-to-plan workflow, and the Trisomy look

Branch `phase-8-roles-workflow` in both repos, built on top of `phase-7-team-sounds-joy`.
Books, study file, viva bank, HTML pages and the deck were **not** updated in this phase (waiting for the team's go-ahead).

## Decisions taken with the team
| Question | Decision |
|---|---|
| Sessions | Keep the planned weekly dates (cycle of 8); hide the Sessions tab. Sessions live in the child's profile (cycle card, attendance) and "All sessions" on the dashboard |
| Infant domain ("not in the assessment") | Kept as it is until the supervisor answers; the switch left the app and the API |
| Skipping an age stage | The open items of that stage are recorded as passed and marked `skipped` |
| App name | Trisomy (تريزومي) |

## Done
| Area | What changed | Status |
|---|---|---|
| Owner boundary | `platform_owner` removed from children, assessments, weekly plans, cycles and sessions routes (`canSeeChild` / `canManageChild` are false for the owner). Owner search, notifications and accounts no longer open a child | API: unit + SQL checked; e2e written, not run |
| Owner dashboard | New `GET /platform/overview` (counts per center, sign-ins, disabled accounts; no child names). New Flutter overview page | Built |
| Accounts | "Move to another center" removed (route + UI). Add account = add a specialist to an **active** center (picker shows name + code, skipped when there is one center). The owner no longer creates children | Built |
| Passwords | Generated passwords: 10 characters, lower-case letters and the digits 2-9 only | Unit tested |
| Usernames typed by hand | Saved as sign-in reads them (Latin digits, lower case, no spaces) in the app; sign-in also retries a digits-looking name as a username | App: unit test written; API: unit tested |
| Center code | Explained where it is typed and shown on every center row | Built |
| Activities book | Default book kept as version 1 (`catalog_versions`); every import is kept; owner restores the default or any version. Add/edit/delete, export, template and the "in assessment" switch removed. Filter side panel (domain list + age stage + search) on wide screens, chips + dropdown on phones | API checked with SQL; app built |
| Profile | No copy/send under profile cards; specialist cards keep download (credentials: copy + download). "Show section tips" renamed "Page help boxes" with a one-line explanation. Sounds = one switch + volume + celebrations | Built |
| Activity log | Owner log limited to center/account/book/sign-in actions (`OWNER_ACTIONS`) | Built |
| Staff dashboard | Rewritten: own children as cards (photo, age, assessment state, last/next assessment, home practice bar, items to check), plans to verify, today's sessions with "All sessions". KPIs, "All specialists", arrange removed. Admins see their own children too | Built |
| Navigation | Sessions tab removed for staff | Built |
| Child profile | Order: profile card, start/continue assessment, weekly plans, progress by domain (+ latest errors report), assessment history, cycle and attendance, "More" (reset password, change specialist, history). Connected devices removed | Built |
| Reassessment | New assessment carries the last passes (`carried`) and every item's previous result (`prevResult`); failed and acquired items are asked again in book order; old assessments untouched | API SQL checked |
| Acquisition | Specialist verification writes `skill_acquisitions` (old `assessment_items.mastered_*` copied, kept but unused). The assessment record is never changed by the plan check; the guardian's home mark is separate | API SQL checked |
| Skip stage | `POST /assessments/:id/domains/:domainId/skip-stage` + "Skip this age stage" button on the stage holding the next item | Built |
| Errors report | Shows the previous result, pre-ticks items still open from the last plan, and an editable explanation per chosen item (sent as `explanations`; default = the book's note) | Built |
| Weekly plan | Each item shows "How to practise"; the family sees the plan first and the numbers under it | Built |
| Child home | Bright welcome with the bear, this week's plan at the top, follow-up (specialist, center, sessions) at the bottom | Built |
| Branding | Name Trisomy (app, web title, manifest, Android label). Palette: awareness blue `#3557C9`, sun `#F5B82E`, coral `#F27A5E`, mint `#4FBFA8`, sky, lilac. New icon (`tool/brand/icon.svg` → web icons, favicon, Android mipmaps) and matching in-app mark | Built (icons rendered and looked at) |

## Files
Backend: `migrations/0008_book_versions_acquisition_reassessment.sql`; `src/common/auth/auth-user.ts`; `src/common/text/username.ts`;
`src/auth/auth.service.ts`; `src/platform/*`; `src/catalog/*`; `src/assessments/*` (`assessment-rules.ts` `stageRange`);
`src/weekly-plans/*`; `src/cycles/*`; `src/showcase/showcase.service.ts`; `src/activity-log/activity-log.service.ts`;
`src/common/errors/app-error.ts`; controllers of children, assessments, weekly plans, cycles; `test/unit/phase8.test.ts`,
`test/unit/text.test.ts`; `test/e2e/phase8.e2e-spec.ts`; `docs/openapi.yaml`; `docs/API.md`; `docs/RUN-LOCAL.md`.

Flutter: `lib/core/share/share_actions.dart`; `lib/core/widgets/credentials_card.dart`, `brand.dart`, `section_hint.dart`;
`lib/core/utils/username_input.dart` (new); `lib/core/shell/app_shell.dart`; `lib/core/theme/*`; `lib/core/sound/sound_fx.dart`;
`lib/core/errors/error_text.dart`; `lib/features/platform/**` (overview page new); `lib/features/catalog/**` (versions sheet new);
`lib/features/cycles/**` (dashboard rewritten); `lib/features/children/presentation/child_details_page.dart`;
`lib/features/assessment/**` (progress card new); `lib/features/weekly_plan/**`; `lib/features/home/child_home_page.dart`;
`lib/features/profile/presentation/*`; `lib/features/staff/presentation/*`; `lib/features/notifications/presentation/notifications_page.dart`;
`lib/features/activity_log/action_labels.dart`; `tool/l10n/strings.py` (685 keys, 53 unused removed); `tool/brand/*`;
`web/*`; `android/app/src/main/AndroidManifest.xml` and mipmaps; `test/username_input_test.dart`.

## Migration
`0008_book_versions_acquisition_reassessment`: `catalog_versions` (+ the current book saved as the default),
`skill_acquisitions` (copied from `assessment_items.mastered_at`), `assessment_items.skipped / carried_from / prev_result`
(+ check: skipped ⇒ pass), `weekly_plan_items.explanation`. Nothing is deleted. Applied at start.

## How to try
1. Owner: dashboard shows the overview; Accounts → add specialist; Activities → Book versions → Restore the default book.
2. Specialist: dashboard child card → profile → Start assessment → "Skip this age stage" → finish → Errors report (pen icon
   for the explanation) → send to plan → child account sees "How to practise".
3. Next cycle: start a new assessment → earlier passes show "Passed in the last assessment", others "Last time: …".

## Known limits
- Flutter was not built or analyzed here (no SDK). Only the project's own checks ran (`tool/check_dart.py`, `tool/l10n/gen.py`).
- API e2e specs (`npm run test:e2e`) were written but not run; unit tests and migrations were run.
- The infant domain stays out of the assessment until the supervisor decides.
- Animations are the existing bear and confetti; no new illustration packages were added.
- Server deploy names (`deploy/oracle/*`) still say Smart Portage on purpose (setup.sh finds its Caddy block by that name).
