# CHANGES-7: editable team cards, the password bear fix, sounds and celebrations

Branch `phase-7-team-sounds-joy` in both repos, built on top of `phase-6-from-references`.
Books, study file, viva bank, HTML pages and the deck were **not** updated in this phase (waiting for the team's go-ahead).

## Done
| # | Item | What changed |
|---|---|---|
| 1 | Password bear out of sync with "show password" | The bear's show/hide report ran during a build (not allowed for an ancestor), so it was dropped. Now reported after the frame, and the focus is read from the field's own FocusNode |
| 1 | Text field focus | The eye button took the focus away from the field (keyboard closed on phones, cursor lost on the web, bear saw "not typing"). It is now outside the focus tree (`ExcludeFocus`) and the field keeps or takes the focus when the eye is pressed. The focused field gets a clear 2 px primary ring and a primary label; error state keeps the error colour |
| 2 | Sounds (profile) | New "Sounds and celebrations" card on the profile: on/off, sound style (soft, bells, playful), volume, sound for new notifications, try buttons. Sounds play when an activity is marked, a skill is mastered, a session is done, something is celebrated, and when new notifications arrive. Remembered on the device |
| 3 | Celebrations for the children | The bear (same drawing as the password bear) now has feelings: cheers with both paws up (skill mastered, whole week done), claps (one activity done, session done), waves and encourages ("not done", "not yet"). Big moments add falling stars, hearts, ribbons, a few emoji and floating balloons. Tap to close; switch off from the profile; the confetti is skipped when the device asks for reduced motion |
| 4 | Development team page | Was a fixed list in the app code. Now loaded from the server and shown as CS Gawda's 3D flip cards (front: photo, name, role, department and ID, bio; back: contact rows that open on tap). The platform owner has "Manage team": add, edit, copy, delete, drag to reorder, photo, card colour, up to 8 contact links per member. Seeded with the current supervisors and the 8 students |

## Files
Backend: `migrations/0007_dev_team.sql`; `src/dev-team/*` (new module: controller, service, dto, pure rules); `src/app.module.ts`;
`tsconfig.unit.json`; `test/unit/dev-team.test.ts`; `test/e2e/dev-team.e2e-spec.ts`; `docs/openapi.yaml` (83 operations); `docs/API.md`; `docs/RUN-LOCAL.md`.

Flutter: `lib/core/widgets/password_field.dart`, `password_mascot.dart`, `celebration.dart`, `joy.dart` (new);
`lib/core/sound/*` (new); `lib/core/share/link_open*.dart` (new); `lib/core/theme/app_theme.dart`, `app_colors.dart`;
`lib/features/about/**` (page rewritten, data + flip card + admin editor new); `lib/features/profile/presentation/sounds_section.dart` (new), `profile_page.dart`;
`lib/features/weekly_plan/presentation/weekly_plan_page.dart`; `lib/features/cycles/presentation/session_widgets.dart`;
`lib/features/notifications/data/notifications_repository.dart`; `lib/features/activity_log/action_labels.dart`;
`lib/core/di/locator.dart`; `tool/l10n/strings.py` (661 keys); `test/dev_team_test.dart`; `docs/RUN-LOCAL.md`.

## Migration
`0007_dev_team`: `dev_team` (one row: the members list as JSON, version, who saved it) and `dev_team_photos`
(member id → file under `uploads/dev-team`). Platform-wide like the catalog: no `center_id`, no center or child data.
Applied at start.

## API
`GET /dev-team` (public), `PUT /dev-team` (platform owner), `GET|POST|DELETE /dev-team/members/:memberId/photo`
(GET public, the others platform owner). Card colours are theme token names, never raw colours. Details in `API.md`.

## How to try
1. Sign in as the platform owner → Profile → "Powered by · Development team" → "Manage team": add a photo and a WhatsApp number to one member → Save → tap the card.
2. Sign out: the same page from the sign-in screen shows the saved cards.
3. Sign-in page: type the password (paws over the eyes), press the eye (one eye peeks and the cursor stays), press again (paws back).
4. Profile → Sounds and celebrations: change the style, press the try buttons and "Show me".
5. As a guardian: mark an activity "Did it" (bear claps), "Did not" (bear waves); mark the last one (big celebration). As the specialist: "Mastered" (big celebration), "Not yet" (encouragement). Record a session as done (clap).

## Verification status (honest)
| Item | Status |
|---|---|
| Migration 0007 | **Run on PostgreSQL 16** after 0001-0006; the seed has 11 members; the save upsert, the member check, the photo upsert / cleanup queries and the id check constraint were run |
| Unit tests (dev team rules) | **2/2 pass** (compiled with tsc, run with node --test) |
| e2e `dev-team.e2e-spec.ts` (4 tests: public read, owner-only save, validation, photos) | **Written, not run** |
| NestJS build | Not built here (packages not installed). New files type-checked alone (only "module not found" for Nest packages) |
| Flutter | **Not built, analysed or run here** (no SDK). Checked: brackets, imports, l10n (661 keys, all used). `test/dev_team_test.dart` written, not run |
| Sounds on the web | Written against Web Audio (`package:web`, already a dependency); **not heard here** |

## Known limits
- **Sounds on Android / iOS / Windows**: without an audio package the app can only play the system click and vibrate. Real tones there need `audioplayers` (asked, not added).
- **Contact links on Android / iOS / Windows**: without `url_launcher` a tapped link is copied (the app says so); on the web it opens in a new tab.
- No photo crop/rotate editor (Gawda's uses the `image` package); the picker already resizes to 800 px.
- Sound and celebration settings are per device, not per account.
- The cards follow the app's theme (light/dark), not Gawda's dark glass background (CLAUDE.md: theme tokens only, no heavy gradients).

## Security and privacy note
The team page and member photos are **public on purpose** (the sign-in page links to them before anyone signs in).
Only put there what each member agreed to publish; personal phone numbers become visible to anyone.
Only the platform owner can change it (403 for everyone else), every change is in the audit log, uploads are checked
by their bytes (JPG / PNG / WebP, 2 MB), member ids are restricted to `[a-z0-9-]`, and only `https`, `http`,
`mailto` and `tel` links are ever opened by the app.
