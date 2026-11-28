# CLAUDE.md: working rules for Portage

Portage = **Flutter app** (`samaahmed19/Portage_Flutter1`: Android, iOS, Web, Windows) + **Node.js backend** (`samaahmed19/Portage_Nodejs`: NestJS + PostgreSQL). Read `docs/reference/00-INDEX.md` first; it points to the feature catalog, architecture, deployment and lessons learned from the team's earlier projects (SalesERP, CS Gawda, MedRep, Ordira, Ardi).

## How to work with the team
1. Talk in **Egyptian Arabic**, short. Code, comments, identifiers, file names and commit messages in **English**. The UI is bilingual (Arabic RTL default + English).
2. Work on your own; ask only when a decision is expensive to undo or genuinely ambiguous. Otherwise pick the most reasonable reading and state the assumption in one line.
3. **All commands for the team go in one block at the end of the message.**
4. **Git:** never push to `main`. Each phase gets a branch named the same in both repos (`phase-<N>-<name>`). After pushing, report the branch names.
5. **No new package** (npm or pub) without asking first: what it is, why, and the alternative without it.
6. **Honesty:** say exactly what was built, what was only syntax-checked, what was run, what was postponed. Never say "works" for something not run.
7. **Secrets never enter git or chat:** JWT secret, DB URLs, owner password, SMTP, Firebase, payment and Meta keys live in env vars. `.env` is git-ignored; `.env.example` lists names only. If a secret gets pasted, tell the team to rotate it.
8. Every phase ships `docs/CHANGES-N.md` (done / files / migration / how to try / status per item / known limits) and updates `docs/openapi.yaml`, `docs/API.md`, the guide, and the viva Q&A.
9. Search the code before building something; if it exists in a reference project, port the pattern (not foreign names).
10. Every user-visible string goes through l10n (ARB on Flutter; `code` + translation on the API). No hard-coded text, no duplicate keys.
11. Don't restyle or "improve" things nobody asked for. "Revert" means exactly back.
12. Anything touching money, contracts or identity data gets an explicit security and legal note in the reply. Legal texts are templates until a lawyer reviews them.
13. UI: no emoji, no heavy gradients, no "AI-generated" look. Loading, empty and error states on every screen.
14. **After every phase, send complete local-run commands twice: Ubuntu (bash) and Windows (cmd).** The projects and the activities file always live in the **Downloads** folder (`~/Downloads`, `%USERPROFILE%\Downloads`). Keep `docs/RUN-LOCAL.md` in both repos up to date with the same commands.
15. **Docs, graduation book, slides, viva and deployment docs follow `docs/reference/09-DOCS-BOOK-DELIVERY.md`**, built from `docs/PROJECT-TRUTH.md` (every number comes from there). Stage files by name (`git add <files>`), never `git add -A` / `git add .`.

## Backend invariants (Portage_Nodejs)
- Tenant data carries `tenant_id`, indexes lead with it, composite FKs; cross-tenant = **404**. Tenant and role come from the DB, never the token.
- One `configureApp()` for production and tests. Stable error shapes. OpenAPI parity test.
- Idempotency-Key on money/contract/message creates. Row locks for races.
- Migrations: numbered SQL, applied at boot after waiting for Postgres. Never edit a merged migration.
- Optional integrations degrade quietly (`isConfigured`).

## Flutter invariants (Portage_Flutter1)
- Feature-first, Cubit, get_it, dio, dartz `Either<Failure,T>`.
- Colours only from theme tokens (getters). `intl` imported with `hide TextDirection`.
- `FocusKeeper`, `AutoDirection`, password field owns its `FocusNode`, errors shown above form buttons, `FormStepper` + `IndexedStack` for long forms.
- Test at 360 / 768 / 1280 / 1920 px; touch targets ≥ 48; dark-mode contrast.
