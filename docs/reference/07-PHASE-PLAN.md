# 07. Phase plan (skeleton until the project description arrives)

## Git workflow
- `main` holds only a README/.gitignore base and merged, reviewed phases. **Nobody pushes features directly to `main`.**
- Each phase = one branch with the **same name in both repos**: `phase-<N>-<short-name>` (e.g. `phase-1-auth`).
- A phase branch starts from the latest `main` (or from the previous phase branch if it isn't merged yet, said in CHANGES).
- At the end of a phase: push both branches, report the branch names, the team reviews and merges by PR.
- Commit messages: imperative, one topic each.

## Phases

| # | Branch | Content | Acceptance |
|---|---|---|---|
| 0 | `phase-0-reference` | This knowledge base, working rules (`CLAUDE.md`), `.gitignore`, README | Docs reviewed by the team |
| 1 | `phase-1-foundation` | Backend: NestJS skeleton, env validation, Postgres in Docker, migrator with wait/retry, `configure-app`, error filter, health, OpenAPI parity test, tenant tables, seed. Flutter: project for android/ios/web/windows, core network/DI/theme/l10n/shell, brand, splash, FocusKeeper, AutoDirection, server address screen | `npm run dev` + `flutter run -d chrome` talk to each other; health green; tests pass |
| 2 | `phase-2-auth` | Sign up/in, sessions & devices, lockout, recovery code, email/phone verify, profile + photo, language/theme/text size, password mascot, idle logout, offline login | Login/reset flows work; isolation test #1 passes |
| 3 | `phase-3-platform` | Owner console, tenants wizard, plans + limits enforced, modules/sections, assistants, branding, developers page, test accounts | A tenant over its limit is refused; read-only mode works |
| 4 | `phase-4-services` | Notifications (+ prefs, SSE, tones, bell), reminders, audit, trash, files, global search, celebration | Live notification < 3 s; restore from trash works |
| 5+ | `phase-5-<domain>` ... | Portage domain features (from the description) | Defined per phase |
| n-2 | `phase-x-face-login` | Face enrol/login (mobile), lockout, device scoping | Works on a real Android device (state honestly if not tested) |
| n-1 | `phase-x-reports-guide` | Reports/export, guide, tour, assistant, bulk import | — |
| n | `phase-x-deploy` | Deploy scripts, hosting, production checklist, docs for the book/viva | Health + 401 checks on the live URL |

Order of domain phases and whether face login, chat, payments, maps or offline-first are needed will be fixed after the description.

## Every phase delivers
1. Code on the phase branch in both repos.
2. `docs/CHANGES-N.md`: what was done, files, migration name, how to try it, status per item (written / syntax-checked only / tested / postponed), known limits.
3. Updated `docs/openapi.yaml`, `docs/API.md`, guide, credentials (local only), viva Q&A.
4. One block of commands to run it.
