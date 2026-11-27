# 01. Features catalog

All features found in the 5 prompts and 10 repos, grouped. Each row says **where the proven pattern lives**, so we port the idea instead of reinventing it.

**Legend**
- **Tier:** `CORE` = every serious product needs it · `COMP` = complementary, built in most of our projects · `HELP` = helper/UX polish · `DOMAIN` = depends on what Portage is (decided after the description)
- **Source:** `ORD-N` Ordira NestJS · `ORD-F` Ordira Flutter/.NET · `SAL` SalesERP (phase number) · `GAW` CS Gawda · `MED` MedRep Pro · `ARDI` Ardi · `P1..P5` the master prompts (1 Ardak, 2 RealEstate-Platform, 3 RealEstate-SalesERP, 4 Land-Ordira, 5 Addendum)

---

## A. Accounts, identity and sessions

| Feature | Tier | Behaviour (the pattern that worked) | Source |
|---|---|---|---|
| Sign up / sign in | CORE | Username **or** email **or** phone. Username unique on the whole platform, so nobody picks a company at login. Same error for wrong password / disabled / deleted (no account enumeration) | GAW, P2, P5 |
| JWT + revocable sessions | CORE | Token carries `sub` (user id) + `sid` (session id) (+ `tid` tenant when useful). User, role and tenant are **reloaded from DB on every request**, never trusted from the token. `user_sessions` table: device list, sign out one device / all others, max 3 devices, default 10 h | ORD-N, GAW, SAL 0.3 |
| Refresh token | COMP | Rotating refresh token stored hashed; interceptor in Flutter refreshes once then signs out | P1, SAL |
| Lockout | CORE | 5 wrong passwords → lock for a few minutes; throttle auth routes (20 req / 15 min) | ORD-N, P4 |
| Account recovery by **6-digit email code** | CORE | Code stored **hashed**, valid 15 min, 5 tries, single use, one new request per minute. `ForgotPassword` answers the same whether the account exists or not. Resetting the password sets `sessions_valid_after` so old tokens die | P5, GAW, ORD-N |
| Email verification / phone verification | CORE | Separate step with its own 6-digit code. Phone via SMS provider behind `ISmsSender`; falls back to dev console log when unset | P5, ARDI |
| SMTP settings from the UI | COMP | Host/Port/User/From/SSL in settings; password **encrypted AES-GCM** with a key derived from the JWT secret; API returns only `hasPassword`. If unset, the "forgot password" option **hides** instead of failing; a **Test** button sends a test mail | P5, GAW |
| **Face login** (mobile only) | COMP | Flutter: ML Kit face detection + **2 random liveness challenges** (turn head / blink / smile) + N frontal shots → **MobileFaceNet** TFLite → 192-d L2-normalised embedding. Server: embeddings per user per device (max 3 devices); match = cosine ≥ **0.65** and beats runner-up by **0.08**; 5 failures / device → 5-min lock; only faces enrolled **on the same device** are candidates. Hidden on web. Use `tflite_flutter ^0.12.1` (0.11 breaks APK namespace) | GAW (`features/face_login`, `AuthService.cs` §FACE), P2 |
| Offline sign-in | COMP | Trusted device that signed in online before: PBKDF2-HMAC-SHA256 verifier (20,000 iterations) in secure storage, **never the password**. Valid 30 days since last online login. On by default on mobile/desktop, **off on web**. Wiped on explicit logout or a 401 | GAW `offline_login.dart`, P5 |
| Idle auto-logout | COMP | Default 180 min of no tap/mouse/key/scroll (per account, 0 = never); a farewell notice 1 min before; last-activity time persisted so closing the tab doesn't cheat it | GAW `idle_logout.dart`, ARDI |
| Profile | CORE | Name, email, phone, photo; change password; confirm email; devices & sessions with "sign out this device" | GAW, SAL, P1 |
| Profile photo refresh | COMP | After upload, update the local cache **and** bump a `profilePhotoVersion` notifier so every avatar rebuilds. Refresh the cache after **every** `GET /me`, not only at login (known GAW bug) | GAW `profile_photo_notifier.dart`, P5 |
| Test / sandbox accounts | COMP | `isTest` flag + query filter isolating test data, orange "TEST" banner, `@BlockTestAccounts()` on sensitive endpoints, `TEST_ACCOUNTS_ENABLED=false` in prod | GAW, P2 |
| Hidden accounts | COMP | Platform owner hidden; a hidden backup admin `sys-<code>` per tenant whose random password is **shown once** | GAW, P5 |
| Credentials dialog | HELP | When a user/admin is created, show the generated password once with Copy | GAW `credentials_dialog.dart` |

## B. Roles, permissions, tenancy and SaaS

| Feature | Tier | Behaviour | Source |
|---|---|---|---|
| Roles + permissions | CORE | Role on endpoint (`@Roles()`), fine permission `@RequirePermission(a,b)` = any of; data-level owner filters; UI `access.ts` is UX only, backend enforces | SAL 0.4, ORD-N |
| Multi-tenant (shared DB) | CORE | `tenant_id` on every tenant table, indexes lead with it, **composite FKs** `(tenant_id, x_id) → x(tenant_id, id)`, UUIDv7 ids, uniqueness per tenant. **Cross-tenant = 404, never 403**. A test walks every table to prove it has `tenant_id` | ORD-N, P4, P5 |
| Marketplace + tenants hybrid | DOMAIN | Public data (published items) readable across tenants via a public endpoint with **whitelisted fields only**; private tenant data stays scoped | P1, P3, ARDI |
| Platform owner console | CORE | Tenants (wizard: tenant + manager + hidden admin + branding + defaults in **one transaction**), plans, requests, payments, reviews, reports, settings, developers, section switches | SAL 1B/18, GAW, P1 |
| Platform assistants | COMP | `PlatformAssistant` role with a permission list (e.g. `tenants,developers,reviews`); optionally sees only the tenants they created | GAW, P2, P5 |
| Plans & limits | COMP | Seats, active items, featured items, storage, modules. **Enforce limits from day one** (GAW stored them without enforcing = tech debt) | MED 16, SAL 18, P5 |
| Subscription states | COMP | trial → active → grace (7 d) → **read-only** (402 `READ_ONLY`, nothing deleted) → suspended (401/403). Global interceptor covers every new write; exceptions in one `ALWAYS_ALLOWED` list. Status cached 30 s | ORD-N billing, SAL, P4 |
| Modules / sections on-off | COMP | 3 levels: platform per tenant → tenant owner → per user. `@RequireModule('chat')` → 403 `MODULE_OFF`; `SectionGate` lock per section | SAL 13/21, P4 |
| Plan requests | COMP | Tenant asks to upgrade, owner approves/rejects; custom price per tenant | SAL 18, MED 16 |
| "Register your company" | COMP | Public application form → owner approves → emails on receive/accept/reject | MED 14, P1 |
| Dashboard viewer accounts | COMP | Read-only account for a set of tenants/regions + extra `ViewerGrants` + "select all" | SAL 21, P3 |
| White-label branding | COMP | Name AR/EN + logo (PNG/JPG/WebP ≤ 400 KB, type checked from bytes) + primary colour, readable **without login** for splash/login | SAL 1B, GAW, P2 |

## C. Platform services (domain-agnostic)

| Feature | Tier | Behaviour | Source |
|---|---|---|---|
| Notifications center | CORE | `notifications` table written by the service (or **Postgres triggers** so any write path notifies), bell + unread counter, "you have N unread" once per sign-in, mute per kind, preferences per kind × channel (in-app / push / email / SMS) | SAL 20, ORD-N, P4 |
| Dispatch worker | CORE | Outbox pattern: worker every 15–60 s sends FCM/SMTP; each channel **disabled gracefully** if not configured | SAL 20, GAW |
| Push (FCM) | COMP | Android + Web (`firebase-messaging-sw.js`); config via `--dart-define`; device tokens endpoint | SAL, GAW |
| Live updates (SSE) | CORE | `GET /events` SSE over Postgres `LISTEN/NOTIFY`, sent **after commit**, payload = ids only, client refetches; "Reconnecting…" banner | ORD-N, ARDI |
| Alert tones | HELP | 4–6 tones generated in code (no files): soft, chime, bell, coin, message, alarm; one per notification kind | SAL `alert/tones.dart`, ARDI |
| Custom sounds | HELP | Upload per account (1 MB), global (3 MB) | GAW sounds |
| Reminders | COMP | For yourself or colleagues ("select all"), quick times, rings with alarm tone, done / snooze 1 h | SAL 26, GAW remainder |
| Chat (internal) | COMP | Rooms the user belongs to only; "new chat" list with **type filter + region filter + type tag**, no duplicates; confirm before send; offline queue; ✓/✓✓ read receipts; Enter sends, Shift+Enter newline; attachments; search in chat | GAW, P5 |
| Leak filter | DOMAIN | Mask phone numbers / emails / links in early messages ("keep contact inside the platform"); owner-configurable | P1, ARDI |
| Global search `Ctrl+K` | COMP | `GET /search` across entities with **Arabic normalisation** + permissions; also searches app sections, tabs and guide answers | SAL 24/26, P1 |
| Arabic normalisation | CORE | أ/إ/آ→ا, ة→ه, ى→ي, strip tashkeel & tatweel, optional "ال", Arabic-Indic digits → Latin. One function shared by backend and Flutter | SAL 24, ORD-N `TextMatch` |
| Audit log | CORE | Who did what, when, for every POST/PUT/PATCH/DELETE (no bodies); **append-only**; per-item history | SAL 0.6, ORD-N |
| Hash-chained event log | DOMAIN | For contracts/deals: each event stores the previous hash, tampering is detectable | P1, P4, ARDI |
| Trash (soft delete) | COMP | `deleted_at`, restore within 30 days, then purge worker; trash + log in one panel | SAL 0.6, GAW |
| Idempotency | CORE | `Idempotency-Key` header on money/contract/message creates; table with partial unique index per tenant; repeat returns the original | ORD-N, SAL 14 |
| Files | CORE | Uploads **not public**: served by `GET /files/:id` with auth; per-tenant folder; type checked from bytes; size limits; images resized + thumbnails; sensitive docs **encrypted at rest** + watermark on view | GAW, P1, P2 |
| File ≠ link | COMP | `library_files` (content) + `file_links` (where it's attached) so one file serves many places | P2 |
| File tools | COMP | PDF merge/split/lock, image↔PDF, Office↔PDF, OCR; each tool shows only if available (`GET /tools/capabilities`); external programs via argument lists + timeout + temp cleanup | SAL 20, GAW |
| File insight (AI) | HELP | Extract text (≤ 250k chars, cached), search inside files, summarise, ask a file. Off quietly if no AI configured | GAW, P5 |
| Reports & export | CORE | One `ReportExporter`: Excel with real numbers + Arabic RTL PDF; **brand footer** "Amer And Mannona Apps · +201011245647" + page numbers; print templates (header, footer, watermark, extra fields) | SAL 11/23, P3 |
| Bulk input | COMP | One / bulk / paste / Excel (template download, per-row validation, rejected rows returned with reason, column mapping) | SAL, MED 5, P3 |
| Excel import/export & backup | COMP | Import, export, backup and migrate old data | MED 5 |
| Chatbot / assistant | COMP | Answers from the on-device guide first (works offline), then server (AI if configured, FAQ otherwise); understands budget/type/area queries; **after 2 misses offers a human**; no emoji, "like a support employee" | SAL 16/25, ARDI, GAW |
| Usage guide | COMP | Single source (`tool/guide/data.py`) → in-app guide + `docs/Sidebar-Guide.html`; help button per section, hint per tab, 30+ "common problems", first-run tour, "Start here" steps | SAL 22/24, P1 |
| Developers page | COMP | Global or per-tenant team; member: name, role, bio, photo (device/Drive/camera + image editor), links resolver (username → full URL), **full WhatsApp number** with fixed greeting "أهلاً فريق تطوير <name>"; 3D flip cards on dark aurora background; public GET (shown on login) | SAL 23, GAW, P2 |
| Social (Meta) | DOMAIN | Post from item to FB/IG (now/scheduled), unified inbox (WhatsApp Cloud API, Messenger, Instagram, email IMAP/SMTP), signed webhooks → `inbound_events` queue → idempotent worker, outbound queue with retry; Meta emulator for dev/tests | ORD-N, SAL 17/22 |
| Payments | DOMAIN | `IPaymentGateway` (Paymob cards/wallets/valU, Fawry, Stripe, InstaPay proof+review); HMAC-verified webhooks; worker closes expired attempts; **no fake bank pages** | SAL 15, ORD-N billing |
| Escrow / e-signature | DOMAIN | Behind `IEscrowProvider` / `ISignatureProvider` with a manual provider first; never claim legal guarantees (escrow needs a licence; ITIDA for legal e-signature) | P1, P2, P3, P4 |
| Google Drive | HELP | OAuth, refresh token encrypted server-side only, sync by item identity | GAW, SAL 12 |
| Data export / deletion | COMP | Tenant data zip (no secrets), account deletion keeping the legal log, privacy & terms pages (AR/EN) | ORD-N, P4 |
| Health | CORE | `GET /health` with DB status; deploy script checks it | ORD-N, P4 |

## D. Offline and sync

| Feature | Tier | Behaviour | Source |
|---|---|---|---|
| Offline API decorator | COMP | `OfflineApiService` wraps `ApiService`: every successful GET cached (3 MB web / 40 MB native per user, wiped on logout); failed writes go to an **outbox** and replay with `Idempotency-Key`; `X-Base-Time` detects conflicts → 409 | GAW, SAL 0.5 |
| Full offline-first | DOMAIN | Drift (SQLite) + outbox + `SyncEngine` + rowversion `SyncHandler` on server, for field apps | MED |
| Online-only actions | CORE | Payments, signing, offers are online-only and the screen says so | P1, P5 |
| Offline banner | COMP | "You're offline" / "Reconnecting…" under the top bar | SAL, ORD-N |
| Drafts | HELP | Unsent text kept when a form closes without saving, restored next time (same initial value only), cleared on save and on logout | GAW `draft_controller.dart` |
| Auto refresh | HELP | Internal refresh / sync without F5, paused while a dialog or field is active | P2 |

## E. UI / UX helpers (Flutter)

| Feature | Tier | Behaviour | Source |
|---|---|---|---|
| Language AR/EN | CORE | ARB files, Arabic default RTL; switch persists locally **and** on the account; switcher labels stay "EN"/"AR"; script fails on missing/duplicate keys or hard-coded strings; latin digits with `ar-EG` | GAW, SAL, ORD-N |
| **FocusKeeper** | CORE | Desktop/web: switching keyboard language (Alt+Shift) blurs the window and the text field loses focus → restore focus to the last field if no click happened within 400 ms | SAL `focus_keeper.dart` (phase 19) |
| Password field focus fix | CORE | Field owns its `FocusNode`; text field bound to locale/direction so changing language doesn't kill typing | P2, GAW |
| **Password mascot** (bear) | HELP | On every password field: covers eyes, peeks with one eye when "show" is on; smiling bear variant | SAL `password_mascot.dart`, ORD-F, GAW |
| Auto text direction | CORE | Each field's direction follows its first strong character; phone/email/URL always LTR; customer text `dir=auto` | SAL `auto_direction.dart` |
| Enter / Esc scopes | HELP | Enter moves to next field, last field presses the dialog's primary button; Esc leaves field → pops page → goes home | GAW `enter_submit_scope.dart` |
| Celebration | HELP | Light confetti in brand colours, pure Flutter, ignores touches, de-duplicated (30 s), off under reduce-motion; fired on milestones (account created, item published, payment confirmed, deal done...) | GAW `celebration.dart`, ARDI |
| Theme | CORE | Light / dark / system saved on the account; colours are tokens in one file (test forbids hard-coded colours); per-account-type palette (`BusinessPalette`), tenant colour wins primary, personal colour wins both | SAL 21/25, ARDI, ORD-N |
| Font pairs | HELP | Heading/body pairs AR+EN with switcher; fallback font if loading fails | SAL 24 |
| UI scale | HELP | One knob (`kUiScale=1.15`, `kFontBoost=1.06`) + text size 85–140 % + compact mode | GAW `ui_scale.dart`, ARDI |
| Sidebar shell | CORE | Grouped sections with light titles, collapsible, icon-only mode, hide button, scrolls; bottom tabs + "More" on phones; per-user layout arrangement (drag order, place in menu/home, "your shortcuts") | SAL 24, GAW ui_layout, ORD-N |
| Sidebar icons by admin | HELP | Stored as `SidebarIcon:<key>` in settings, default fallback | P5 |
| Browser refresh keeps page | CORE | F5 returns to the same route; `vercel.json` SPA rewrites | P5, P2 |
| Navigation | CORE | Prefer `replace` over `push`; no back arrow on pickers that are replaced by the next page | P5 |
| Form stepper | CORE | `FormStepper` + `IndexedStack` so validation sees all fields; required/optional badge (`fieldDeco`); error bar **above** the buttons (not SnackBar); floating save; autosave draft | SAL 21, MED 15 |
| Step shapes | HELP | Tilted tile, hexagon, leaf, pebble + wavy dashed line, check mark, `StepStrip` | SAL 24 |
| Pickers & chips | CORE | `PickerField` / `showChoiceSheet` with search (not dropdowns), `ChoiceChipsField`, `ChipListField`, `SelectAllChip` | MED 15, SAL |
| Image picking & editing | COMP | Device / URL / Drive / camera; editor: crop, zoom, rotate, flip | SAL `image_editor.dart`, GAW |
| Undo / redo & checkpoints | HELP | Undo stack for long forms; named snapshots restore | GAW `undo_stack.dart`, checkpoints |
| Motion | HELP | Card fade-in, shimmer/skeleton, subtle drifting icons; all off under reduce-motion | SAL `business_animations.dart` |
| Empty / loading / error states | CORE | Helpful empty text + action button, skeletons, error view with Retry | all |
| Explain note | HELP | Short line in a soft box above tools | GAW `explain_note.dart` |
| Dhikr line | HELP | Optional, off by default, rotates every 12 s | GAW `dhikr_service.dart`, MED |
| Confirm by typing | HELP | Bulk delete requires typing "مسح" | P1 |
| Brand | CORE | "Amer And Mannona Apps" AM vector logo (CustomPaint/SVG) on splash, login (top & bottom), developers, footer, "Powered by" under sidebar; tenant logo next to it on login | SAL 23, P3 |
| Splash | COMP | `flutter_native_splash` + web `#splash` element; regenerate Android drawables when the logo changes | GAW, P2 |

## F. Domain candidates (from the real-estate prompts)

Kept here so nothing is lost; we pick what fits once the Portage description arrives.

- Listings: type, area with unit conversion (feddan = 24 qirat = 4200.83 m², qirat = 24 sahm ≈ 175.03 m²), price total/per-m², installments, location tree (governorate → city → district), map point + polygon, utilities, legal status, media, private documents, status machine with history, featured/boost, expiry & renewal.
- Search: filters in any unit, map clustering, draw-to-search, favourites, compare 2–4, saved search alerts, area price index, similar items, public SEO page.
- Trust: KYC (encrypted national ID, masked display, retention deletion), ownership review badges, duplicate detection (coordinates/area/number/image hash), reports, ratings after real interactions only, blacklist, dispute center.
- Deal room: viewings with slots, reminders, GPS check-in; offers (append-only rounds, one active offer), reservations with row locks, deposit via manual escrow provider, contracts (templates with `{{vars}}`, versions with diff, OTP-consent signing, Arabic PDF with SHA-256 + QR verify page), registration checklist.
- Offices: CRM leads, round-robin, commissions, targets, public office page `/o/{slug}`.
- Calculators: installments, mortgage, building cost, unit converter, deal costs.

Ardi (`feature/ardi-helpers-v3`, `docs/FEATURES.md`) is the most complete implementation of this list in .NET; reuse its rules (pricing index, fairness badge, valuation) if Portage is a marketplace.
