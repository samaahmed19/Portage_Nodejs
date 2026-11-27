# 02. Functional and non-functional requirements (baseline)

These are the requirements every one of our projects ended up needing. Portage-specific functional requirements get added after the project description; this file is the **floor**, not the ceiling.

## 1. Functional requirements (platform baseline)

| ID | Requirement |
|---|---|
| FR-01 | Users can register, sign in with username/email/phone + password, and sign out from one device or all others. |
| FR-02 | Users can recover their account with a 6-digit email code and verify email and phone. |
| FR-03 | Mobile users can enrol their face on a device and sign in with it (liveness first); the option is hidden where unsupported. |
| FR-04 | Users can manage their profile (name, email, phone, photo, password, language, theme, text size) and see their active sessions. |
| FR-05 | The platform owner manages tenants, plans, limits, modules, sections, settings, developers and assistants from one console. |
| FR-06 | Every action is authorised by role + permission + tenant + module; cross-tenant access returns 404. |
| FR-07 | Users receive in-app notifications live, and push/email when enabled, with per-kind preferences. |
| FR-08 | Users can search everything they are allowed to see from one search box (`Ctrl+K`), Arabic-insensitive. |
| FR-09 | Every create/update/delete is audited; deleted items go to a trash and can be restored for 30 days. |
| FR-10 | Lists support pagination, filters, sort, Excel/PDF export; bulk input via paste or Excel with row-level errors. |
| FR-11 | Files are uploaded with type/size checks and served only through authorised endpoints. |
| FR-12 | A guide, a first-run tour and an assistant explain each section in Arabic and English. |
| FR-13 | The app works on Android, iOS, Web and Windows from one Flutter codebase, in Arabic (RTL) and English. |
| FR-14 | Duplicate submissions (double tap, network retry) create one record only. |
| FR-15 | The app keeps working read-only offline with cached data and queues safe writes; money/contract actions are online-only. |

## 2. Non-functional requirements

### Security
| ID | Requirement | How (proven pattern) |
|---|---|---|
| NFR-S1 | OWASP Top-10 baseline | `helmet`, strict CORS from `CLIENT_URL`, HTTPS only, validation on every DTO (`whitelist`), parameterised queries only |
| NFR-S2 | Passwords | bcrypt/argon2; never logged; same error for all login failures; lockout after 5 tries |
| NFR-S3 | Tokens | Short-lived JWT (`sub`,`sid`), user reloaded from DB each request, sessions revocable, `sessions_valid_after` after reset |
| NFR-S4 | Rate limiting | auth 20/15 min, OTP/codes 1/min + 5 tries, chat/offers per hour |
| NFR-S5 | Secrets | Only env vars; `.env` git-ignored; `.env.example` has names only; boot **refuses** a weak/missing `JWT_SECRET` (< 32 chars) |
| NFR-S6 | Sensitive data at rest | AES-256-GCM `SecretBox` for SMTP passwords, channel tokens, national IDs, refresh tokens; key from env |
| NFR-S7 | Files | Type from magic bytes, size caps, private storage outside the public root, signed short-lived links (15–30 min) for externals |
| NFR-S8 | Privacy | Phone hidden unless the owner agrees; masked IDs; retention policy (audit 180 d, notifications 90 d, trash 30 d); data export and deletion; Egyptian personal data protection law |
| NFR-S9 | Logging | No tokens, cookies, bodies or personal data in logs or error tracking |

### Performance and scale
| ID | Requirement |
|---|---|
| NFR-P1 | API p95 < 300 ms for list/detail endpoints at demo volume; dashboards < 3 s (pre-aggregated rollups, not raw scans) |
| NFR-P2 | Live notification delivered < 3 s after commit (SSE) |
| NFR-P3 | Pagination on every list; indexes lead with `tenant_id`; thumbnails for images; HTTP caching for public pages |
| NFR-P4 | Flutter web first load < 4 s on 4G; no jank on 360 px phones |

### Reliability
| ID | Requirement |
|---|---|
| NFR-R1 | Webhook and queue handlers are idempotent (providers redeliver) |
| NFR-R2 | Workers use `FOR UPDATE SKIP LOCKED`, retry with backoff, and never crash the API |
| NFR-R3 | Migrations run in a transaction at startup **after waiting for the database** (retry loop) |
| NFR-R4 | Optional integrations (SMTP, FCM, SMS, payments, AI, Meta) degrade gracefully: the feature hides or says "not configured" |
| NFR-R5 | Daily DB backup, kept 14 days, copied off the server |

### Usability, i18n and accessibility
| ID | Requirement |
|---|---|
| NFR-U1 | Arabic default, full RTL, logical paddings, mirrored directional icons, Latin digits |
| NFR-U2 | Works at 360 / 768 / 1280 / 1920 px with no overflow; max content width 1200 |
| NFR-U3 | Touch targets ≥ 48 px, WCAG AA contrast (also in dark mode), `Semantics` labels on icon buttons |
| NFR-U4 | No emoji in the UI, no heavy gradients, no "AI-generated" look; calm, consistent design tokens |
| NFR-U5 | Every screen has loading, empty and error states; errors are human Arabic text |

### Maintainability and quality
| ID | Requirement |
|---|---|
| NFR-M1 | One architecture per side (NestJS modules; Flutter feature-first + Cubit) and one way of doing each thing |
| NFR-M2 | OpenAPI spec kept in parity with routes (a test fails otherwise) |
| NFR-M3 | Tests: unit for pure logic, e2e for tenant isolation, error shapes, idempotency, races; `flutter analyze` clean |
| NFR-M4 | Every phase ships `docs/CHANGES-N.md` with: done / syntax-checked only / tested / postponed / known limits |
| NFR-M5 | No new package without approval and a stated alternative |

### Portability and deployment
| ID | Requirement |
|---|---|
| NFR-D1 | One command for local dev (DB in Docker + migrations + API + web) |
| NFR-D2 | Same pipeline in tests and production (`configureApp()` shared) |
| NFR-D3 | Deploy scripts never upload secrets or wipe uploads; post-deploy health and version check |
