# 03. Backend architecture: Node.js

The earlier projects (SalesERP, CS Gawda, MedRep, Ardi) used **.NET 8**. Portage uses **Node.js**. We already have a working, tested Node backend from the same team: **Ordira `master` (NestJS 11 + Drizzle + PostgreSQL)**. Portage copies its skeleton and its rules, then ports the .NET features on top.

## 1. Stack (proposal: confirm in `08-OPEN-DECISIONS.md`)

| Concern | Choice | Why |
|---|---|---|
| Runtime | Node 22 LTS (or 24 like Ordira) + TypeScript (strict) | Typed DTOs and services, same language as tooling |
| Framework | **NestJS 11** (Express adapter) | Modules, DI, guards, interceptors, pipes map 1:1 to the .NET layers and filters we already know |
| Database | **PostgreSQL 16+** | JSONB, `LISTEN/NOTIFY` for live events, `SKIP LOCKED` queues, triggers for rollups, free hosted options (Neon/Supabase) |
| ORM | **Drizzle ORM** + drizzle-kit SQL migrations (Ordira) | SQL-first, typed, fast; hand-written SQL migrations allowed for triggers |
| Validation | class-validator + class-transformer (`whitelist`, `transform`) | Ordira pattern |
| Auth | @nestjs/jwt + passport-jwt, bcryptjs | Ordira pattern + sessions from CS Gawda |
| Rate limiting | @nestjs/throttler | auth + OTP + chat |
| Security headers | helmet, cookie-parser, cors | Ordira |
| Mail | nodemailer (SMTP) | Ordira, password reset, notifications |
| Push | firebase-admin (needs approval + Firebase project) | FCM like SalesERP/CS Gawda |
| Excel | exceljs (needs approval) | replaces ClosedXML |
| PDF (Arabic RTL) | **decision**: `pdfmake` + Arabic font & reshaping, or HTML→PDF with headless Chromium (Playwright) | replaces QuestPDF/PdfSharpCore; RTL quality matters |
| Dates | luxon | Ordira (time zones via `pg_timezone_names`) |
| Ids | UUIDv7 | Ordira |
| Tests | `node --test` + supertest against a real `_test` Postgres; Playwright e2e for web if needed | Ordira |
| Lint | oxlint or eslint | Ordira uses oxlint |
| Docs | hand-written `docs/openapi.yaml` + parity test + Swagger UI outside production | Ordira |

## 2. Mapping the .NET patterns to NestJS

| .NET (SalesERP / CS Gawda / Ardi) | NestJS equivalent in Portage |
|---|---|
| 4 layers: Domain / Application / Infrastructure / Presentation | `src/<module>/` with `*.controller.ts` (presentation) → `*.service.ts` (application) → `schemas/*.table.ts` + repositories (infrastructure); pure domain rules in `src/<module>/domain/*.ts` and `packages/shared` |
| `Program.cs` pipeline | `configure-app.ts` used by **both** `main.ts` and tests |
| `ExceptionMiddleware` `{statusCode,error}` | `AllExceptionsFilter`: stable shapes (400 `Validation failed` + fields, 401, 403 `{code}`, 404, 409 `Duplicate value` + fields, 402 `READ_ONLY`) + Postgres error mapping (23505→409, 23503→404, 22P02→400) |
| `[Authorize(Roles)]` | `@Auth()` + `@Roles('owner')` guards |
| `[RequirePermission(a,b)]` | `@RequirePermission('a','b')` + `PermissionsGuard` |
| `[RequireModule]`, `SectionGateFilter` | `@RequireModule('chat')` + `ModulesGuard` → 403 `MODULE_OFF` |
| `CompanyStatusFilter`, `ReadOnlyAccountFilter` | global `TenantStatusInterceptor` (402 READ_ONLY / 403 SUSPENDED) with an `ALWAYS_ALLOWED` list |
| `[BlockTestAccounts]` | `@BlockTestAccounts()` guard |
| `[SkipCompanyStatusCheck]`, `PortalBoundaryFilter` | `@SkipTenantStatus()` metadata; `PortalGuard` keeps customer accounts off admin routes |
| `ITenantContext` + EF global query filter | `@TenantId()` decorator; **every** query passes `tenantId` explicitly; composite FKs make the DB reject cross-tenant rows; a test enumerates all tables |
| `AuditMiddleware` | `AuditInterceptor` on mutating methods (no bodies) |
| `IdempotencyKeys` table | `common/idempotency.ts` (Ordira) |
| `BackgroundService` workers | `@nestjs/schedule` or simple `setInterval` services started in `onApplicationBootstrap`, each job a `FOR UPDATE SKIP LOCKED` batch; one place to disable them in tests |
| `AppSettings` key/value | `app_settings` table (key ≤ 100 chars, JSONB value) + `SettingsService` cache |
| `IEmailSender.IsConfigured` etc. | provider interfaces with a `Disabled*` implementation when env is empty |
| `SecretBox` AES-GCM | `common/secret-box.ts` (Ordira) |
| `L.T(ar,en)` | `t(ar, en)` helper; API errors carry a `code` the client translates |
| Identity token providers (6-digit codes) | `verification_codes` table: `purpose`, `code_hash`, `expires_at`, `attempts`, `used_at` |
| SignalR / polling | **SSE** `GET /events` over `LISTEN/NOTIFY` (Ordira) |

## 3. Folder layout (backend repo `Portage_Nodejs`)

```
Portage_Nodejs/
├── CLAUDE.md                     working rules
├── README.md
├── package.json                  scripts: dev, build, test, lint, db:*, swagger
├── .env.example                  names only, no values
├── docker-compose.dev.yml        postgres (+ mailpit/greenmail for SMTP tests)
├── docs/
│   ├── reference/                this knowledge base
│   ├── openapi.yaml
│   ├── API.md
│   └── CHANGES-N.md
├── scripts/                      dev.mjs, migrate.mjs, seed.mjs, deploy/*.sh
├── drizzle/                      0000_init.sql, ... + meta/_journal.json
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── configure-app.ts          shared by main + tests
│   ├── config/env.validation.ts  refuse to boot on bad env
│   ├── common/
│   │   ├── decorators/           @Auth @Roles @CurrentUser @TenantId @RequirePermission @RequireModule @BlockTestAccounts @Public
│   │   ├── guards/               jwt, roles, permissions, modules, test-accounts, portal
│   │   ├── interceptors/         audit, tenant-status (read-only), timing
│   │   ├── filters/              all-exceptions.filter.ts
│   │   ├── pipes/                parse-id.pipe.ts
│   │   ├── idempotency.ts
│   │   ├── secret-box.ts
│   │   ├── arabic-normalize.ts   (or import from shared)
│   │   ├── files/                file-store (local → S3 later), magic-bytes check
│   │   └── error-tracking.ts     optional Sentry, no PII
│   ├── database/                 module, schema index, relations, columns (uuidv7, timestamps, tenantId), pg-errors, tenant-ref
│   ├── events/                   SSE + LISTEN/NOTIFY live events
│   ├── mail/                     nodemailer + outbox in dev
│   ├── notifications/            table, preferences, dispatch worker, push (FCM), tones metadata
│   ├── auth/                     login, refresh, sessions, recovery codes, email/phone verify, face login, lockout
│   ├── users/  tenants/  plans/  platform/  settings/  branding/  developers/
│   ├── audit/  trash/  search/  files/  tools/  reports/  reminders/  chat/  assistant/
│   ├── health/
│   └── <domain modules>/         decided after the project description
└── test/                         env-bootstrap.ts, pg-setup.ts, helpers.ts, *.e2e-spec.ts
```

Each module: `x.module.ts`, `x.controller.ts`, `x.service.ts`, `dto/*.dto.ts`, `schemas/*.table.ts`, `x.mapper.ts`, and `domain/*.ts` for pure rules (unit-tested).

## 4. Core rules (non-negotiable)

1. **Tenant invariant.** Every tenant table: `tenant_id` + indexes leading with it + composite FKs. Controllers get `tenantId` from `@TenantId()` (loaded from DB), pass it explicitly to services. Cross-tenant = **404**. `test/isolation.e2e-spec.ts` covers every resource, and `test/tenant-coverage.spec.ts` fails if a new table has no `tenant_id` (or isn't on the documented exception list).
2. **JWT carries `sub` + `sid` only.** `JwtStrategy.validate` loads user + session; a revoked session, disabled user, or token older than `sessions_valid_after` → 401.
3. **One pipeline.** `configureApp(app)` sets prefix `/api`, helmet, cookie-parser, CORS from `CLIENT_URL`, validation pipe, exception filter. Tests use the same function.
4. **Errors are stable** and covered by `error-shapes.e2e-spec.ts`. The Flutter client translates by `code`.
5. **Idempotency** on creates that move money, sign, or send messages.
6. **Transactions + row locks** for races (e.g. reservations: one winner). Write a race test.
7. **Optional integrations degrade quietly.** Each provider has `isConfigured`; UI asks `GET /capabilities`.
8. **Every new route** updates `docs/openapi.yaml` (parity test) and `docs/API.md`.
9. **Migrations** are numbered SQL files applied in a transaction at boot, after waiting for Postgres (retry), never edited after merge. New columns nullable or with defaults.
10. **No secrets in git.** `JWT_SECRET ≥ 32`, `DATABASE_URL`, `SECRET_BOX_KEY`, SMTP, FCM, payment keys: env only.

## 5. Key tables (platform baseline)

`tenants, users, user_sessions, verification_codes, password_resets(optional), face_enrollments, roles/permissions (or role enum + user_permissions), plans, tenant_subscriptions, plan_requests, modules_state, app_settings, branding, developers, notifications, notification_preferences, device_tokens, reminders, chat_rooms, chat_members, chat_messages, files, file_links, audit_logs, trash_items (or deleted_at columns), idempotency_keys, inbound_events/outbound_events (if channels), live_events (via NOTIFY only)`.

Domain tables are added after the project description.

## 6. Face login on Node (port of CS Gawda `AuthService` §FACE)

- `POST /auth/face/enroll` (signed in): body `{ deviceId, embedding: number[192] }`; reject length ≠ 192 or NaN/Infinity; L2-normalise; max 3 devices per user; eligible roles configurable.
- `POST /auth/face/login`: `{ deviceId, embedding }` → candidates = enrolments **on this device**; score = dot product; best ≥ `FACE_THRESHOLD` (0.65) **and** best − runner-up ≥ `FACE_MARGIN` (0.08) → open a session exactly like password login; 5 failures per device → 5-minute lock.
- `DELETE /auth/face/:deviceId`. Enrolments survive logout and session expiry.
- Liveness runs on the device only: document it as a deterrent, not a guarantee.

## 7. Workers (start list)

`NotificationDispatchWorker` (15–60 s), `ReminderWorker`, `RetentionWorker` (audit 180 d, notifications 90 d, trash 30 d, expired codes), `SubscriptionWorker` (trial/grace/read-only, reminders before expiry), plus domain workers later. All use `SKIP LOCKED`, are idempotent, and can be turned off with `WORKERS_ENABLED=false`.

> Hosting note: platforms that sleep idle apps (free tiers, IIS) also stop workers. See `05-DEPLOYMENT.md`.
