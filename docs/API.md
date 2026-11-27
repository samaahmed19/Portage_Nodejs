# Smart Portage API (phase 1: accounts)

Base URL: `/api`. JSON in and out. Every route needs `Authorization: Bearer <token>` except `POST /auth/login` and `GET /health`.

## Errors
Always `{ "statusCode": 400, "code": "VALIDATION_FAILED", "message": "...", "fields": { "fullName": "..." } }`.
The app translates by `code`:

| code | status | meaning |
|---|---|---|
| VALIDATION_FAILED / INVALID_ID | 400 | bad input |
| INVALID_CREDENTIALS | 401 | wrong sign-in (same answer for unknown user, wrong password, locked, disabled) |
| UNAUTHORIZED | 401 | no/expired/revoked session |
| FORBIDDEN | 403 | role not allowed |
| CENTER_SUSPENDED | 403 | the account's center is suspended |
| NOT_FOUND | 404 | missing **or belongs to someone you cannot see** (never 403 for other centers) |
| DUPLICATE_VALUE | 409 | unique value taken (`fields` says which) |
| SPECIALIST_HAS_CHILDREN | 409 | move the children first (`reassignToId`) |
| MAIN_ADMIN_PROTECTED | 403 | main admin cannot be changed/deleted this way |
| WRONG_PASSWORD, WEAK_PASSWORD, INVALID_SPECIALIST, CANNOT_REMOVE_SELF | 400 | |
| FILE_TOO_LARGE | 413 | photo > 2 MB |
| UNSUPPORTED_FILE | 400 | not JPG/PNG/WebP (checked from the bytes) |
| TOO_MANY_REQUESTS | 429 | rate limit (login: 20 / 15 min / IP) |

## Roles
`platform_owner` (hidden) · `center_admin` (main admin + hidden backup `sys-<code>`) · `specialist` (may be granted admin) · `child` (used by the guardian).

## Endpoints

### Auth
| Method | Path | Who | Notes |
|---|---|---|---|
| POST | /auth/login | public | `{ identifier, password, deviceId?, deviceName?, platform? }` → `{ token, expiresAt, deviceId, user }`. Identifier = username, or a phone/email enabled for sign-in |
| POST | /auth/logout | any | ends this device's session |
| GET | /auth/me | any | account summary |
| POST | /auth/change-password | any | `{ currentPassword, newPassword }`; other devices signed out |
| GET | /auth/sessions | any | connected devices |
| DELETE | /auth/sessions/:id | any | sign one device out |
| POST | /auth/sessions/revoke-others | any | sign out all other devices |

### Profile (own account)
| GET | /profile | profile + contacts (+ child data, completeness) |
| PATCH | /profile | `{ displayName?, locale?, theme?, child?: { fullName, nameEn, birthDate, gender, guardianName, guardianRelation, address, notes } }` |
| PUT | /profile/contacts | `{ contacts: [{ kind, value, label?, isPrimary? }] }` (replaces all) → includes `loginConflicts` |
| POST | /profile/photo | multipart `photo` (≤ 2 MB, JPG/PNG/WebP) |
| DELETE | /profile/photo | |
| GET | /accounts/:id/photo | photo bytes for anyone allowed to see the account |

### Children (specialists, center admins, platform)
| GET | /children?q=&specialistId=&centerId= | specialist: own children; admin: whole center |
| POST | /children | `{ fullName*, ageYears*, ageMonths?, nameEn?, phone?, specialistId?, centerId? }` → `{ child, credentials: { username, password }, next: { step: 'assessment', childId } }` |
| GET | /children/:id | full profile |
| PATCH | /children/:id/profile · PUT /children/:id/contacts · POST /children/:id/photo | edit like /profile |
| PATCH | /children/:id/specialist | admins: `{ specialistId }` |
| POST | /children/:id/reset-password | `{ newPassword? }` (empty → default) → credentials; all devices signed out |
| GET | /children/:id/sessions · DELETE /children/:id/sessions/:sid · POST /children/:id/sessions/revoke-all | |

### Staff (center admins, platform)
| GET | /staff?centerId= | specialists + admins (hidden accounts only for the platform) |
| POST | /staff | `{ displayName*, username?, password?, phone?, email?, isAdmin?, centerId? }` → credentials |
| GET | /staff/:id | |
| PATCH | /staff/:id/profile · PUT /staff/:id/contacts | |
| DELETE | /staff/:id | `{ reassignToId? }` required when they follow children |
| POST / DELETE | /staff/:id/admin | grant / revoke admin rights |
| POST | /staff/:id/reset-password | `{ newPassword? }` (empty → generated, shown once) |
| GET | /staff/:id/sessions · POST /staff/:id/sessions/revoke-all | |

### Platform (owner only)
| GET / POST | /platform/centers | POST: `{ name, code, phone?, address?, adminName, adminUsername?, adminPassword? }` → center + main admin + hidden backup admin (password shown once) |
| PATCH | /platform/centers/:id | `{ name?, status?: active|suspended, phone?, address? }` |
| POST | /platform/centers/:id/backup-admin/reset | new backup admin password (shown once) |
| GET | /platform/accounts?centerId=&role=&q= | every account, hidden ones included |
| PATCH | /platform/accounts/:id/move | `{ centerId, specialistId? }` (child needs a specialist of the target center) |
| PATCH | /platform/accounts/:id/status | `{ status: active|disabled }` |
| POST | /platform/accounts/:id/reset-password | `{ newPassword? }` |

### Health
| GET | /health | public | `{ status, db, time }` |
