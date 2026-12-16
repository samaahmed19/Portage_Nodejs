"""Content of the Smart Portage HTML documentation. Every number comes from docs/PROJECT-TRUTH.md."""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROUTES = json.load(open(os.path.join(HERE, "..", "book", "src", "api_routes.json")))

# ---------------------------------------------------------------- 01 frontend overview
FE_EN = [
 ("what", "What the app is", """
Smart Portage is one Flutter code base for **Android, iOS, Web and Windows**. Arabic (right to left) is the default; English is complete. It talks to the Node.js API over HTTPS with a Bearer token.

| Item | Value |
|---|---|
| Dart files in `lib` (without generated l10n) | 119 |
| Lines | 15,993 |
| Feature modules | 16 |
| Pages | 33 |
| Interface texts (AR + EN) | 806 |
"""),
 ("arch", "Architecture", """
Feature-first. Each feature has `data/` (repository + models) and `presentation/` (pages, widgets). `core/` holds what every feature shares.

- **State:** Cubit (flutter_bloc). A generic `LoadCubit<T>` gives every screen the same loading / loaded / failed states with `reload()` and `reload(quiet: true)`.
- **DI:** get_it (`sl<T>()`), registered in `core/di/locator.dart`.
- **Network:** dio in `ApiClient`; every call returns `Either<Failure, T>` (dartz). `Failure.code` is the API's stable error code; `errorText()` turns it into a translated message.
- **Session:** `SessionCubit` (restore, login, guest, logout); token in secure storage; language and theme on the account.
- **Texts:** one source `tool/l10n/strings.py` → `lib/l10n/app_ar.arb` + `app_en.arb` (`python3 tool/l10n/gen.py`).
"""),
 ("accounts", "Account kinds and what they see", """
| Account | Tabs in the shell |
|---|---|
| Platform owner | Centers · Accounts · Activities · Profile |
| Center admin / specialist with admin rights | Children · Staff · Activities · Profile |
| Specialist | Children · Activities · Profile |
| Child (used by the guardian) | Home · Profile |
| Guest | Children · Activities (read-only, banner with "Sign in") |

Wide screens (≥ 840 px) show a navigation rail; phones show a bottom bar. The selected tab is remembered per role on the device.
"""),
 ("screens", "Screen map", """
| Feature | Screens |
|---|---|
| auth | Splash, Sign in (bear, guest button) |
| children | Children list, Create child (stepper), Child created (credentials card), Child details (actions + assessments history) |
| staff | Staff list, Create specialist, Specialist details |
| platform | Centers, Create center, Accounts |
| profile | Profile, Edit profile (stepper), Contacts editor, Devices, Change password dialog |
| catalog | Activities (domains, search, add/edit/delete, import/export), Activity dialog, Import review |
| assessment | Entry (start or continue), Overview (domains), Domain table (can do / cannot do, next-domain prompt), Errors report (domain steps, tick activities), History card |
| weekly_plan | Weekly plan page (follow-up: guardian did it / did not, specialist mastered / not yet, progress card), Weekly plans card (child page, child home) |
| cycles | Dashboard (KPI strip, card grid, Arrange sheet), Sessions (week view, filters), Child cycle card, Session sheet |
| notifications | Bell (unread badge), Notifications page |
| activity_log | Center activity log, Child history |
| search | Search (children, specialists) |
| about | Development team (Powered by) |
| home | Child home (cycle week, next session, this week at home) |
"""),
 ("widgets", "Shared widgets", """
- `FormStepper` + `IndexedStack`: long forms in steps that keep their state.
- `FocusKeeper`: keeps keyboard focus when the layout changes.
- `AutoDirection`: text direction from the first strong character (mixed Arabic/English).
- `ShareableCard`: copy, screenshot, download (PNG), send, print for any card.
- `PasswordMascotScope` / `PasswordMascotField`: the animated bear (follows typing, covers its eyes while hidden).
- `LoadingView`, `EmptyView`, `ErrorView`, `FormErrorBar` (errors above the buttons), `confirmDialog`, `celebrate`.
"""),
 ("run", "Run it", """
```bash
cd ~/Downloads/Portage_Flutter1
flutter pub get
flutter gen-l10n
flutter run -d web-server --web-port 8090 --dart-define-from-file=env/dev.json
```
The API must run on `http://localhost:5000`. Open `http://localhost:8090`.
"""),

 ("phases789", "Phases 7 to 9b in the app", """
- **Phase 7:** password bear fixed; sounds and celebrations (respect the reduced-motion setting); the development team page with 3D flip cards, edited by the owner.
- **Phase 8:** the name **Trisomy**, new palette (blue `#3557C9`, sun, coral, mint, sky, lilac) and icon; the owner sees an overview instead of children's clinical data; book versions sheet; errors report with previous result, pre-ticked open items and an editable explanation; redesigned child home.
- **Phase 9 (`games` feature):** `PlanGamesCard` on a plan item (ages 3 to 6) → choose a game type → draft → `GameReviewPage` (edit, approve, delete) → the child plays approved games in `GamePlayerPage`; each play is an attempt.
- **Phase 9b (`guides` feature):** `GuideJobPanel` (progress + stop) for the background run; `ActivityGuideTile` with approve, edit (`GuideEditPage`) and withdraw; the family sees the approved guide inside the weekly plan.
"""),
 ("diagrams", "Diagrams", """
53 UML diagrams drawn from the code live in the backend repo under `docs/diagrams` (draw.io files, SVG, PNG and the Python sources). `docs/diagrams/Trisomy_Diagrams_Explained.html` explains each one in Arabic and English.
"""),
]
FE_AR = [
 ("what", "التطبيق ده إيه", """
كود Flutter واحد شغال على **أندرويد و iOS والويب وويندوز**. العربي هو الأساسي (من اليمين للشمال) والإنجليزي كامل. بيكلّم السيرفر بـ token.

- 72 ملف Dart، و 7,343 سطر.
- 8 أجزاء (features)، و 21 شاشة، و 2 dialog.
- 806 نص في الواجهة، كل نص بالعربي والإنجليزي.
"""),
 ("arch", "التقسيمة", """
كل جزء ليه فولدر `data` (الكلام مع السيرفر) وفولدر `presentation` (الشاشات).

- **الحالة:** Cubit. فيه `LoadCubit` واحد بيدّي كل شاشة نفس الحالات: بيحمّل، جاهز، فيه مشكلة.
- **الاتصال:** dio، وكل نتيجة يا إما `Failure` يا إما البيانات.
- **الرسائل:** السيرفر بيبعت كود ثابت للخطأ، والتطبيق بيترجمه.
- **النصوص:** ملف واحد بيطلّع العربي والإنجليزي ويتأكد إن مفيش حاجة ناقصة.
"""),
 ("accounts", "كل حساب بيشوف إيه", """
| الحساب | التابات |
|---|---|
| مالك المنصة | المراكز · الحسابات · الأنشطة · البروفايل |
| مدير المركز | الأطفال · الأخصائيين · الأنشطة · البروفايل |
| الأخصائي | الأطفال · الأنشطة · البروفايل |
| حساب الطفل (ولي الأمر) | الرئيسية · البروفايل |
| الضيف | للعرض بس، ومعاه شريط "ادخل بحسابك" |
"""),
 ("screens", "الشاشات", """
- الدخول: الدبدوب وزرار "استكشف كضيف".
- الأطفال: القايمة، وإضافة طفل على خطوات، وكارت بيانات الدخول، وصفحة الطفل وتقييماته.
- الأنشطة: المجالات والبحث والإضافة والتعديل والحذف، والرفع مع شاشة مراجعة، والتصدير.
- التقييم: البداية، وصفحة المجالات، وجدول المجال (يقدر / ما يقدرش).
"""),
 ("run", "التشغيل", """
```bash
cd ~/Downloads/Portage_Flutter1
flutter pub get
flutter gen-l10n
flutter run -d web-server --web-port 8090 --dart-define-from-file=env/dev.json
```
لازم السيرفر يكون شغال على 5000. افتح `http://localhost:8090`.
"""),

 ("phases789", "المراحل 7 لـ 9b في التطبيق", """
- **مرحلة 7:** تصليح الدبدوب في الباسورد، أصوات واحتفالات (بتحترم إعداد تقليل الحركة)، وصفحة فريق التطوير بكروت بتتقلب، والمالك بيعدلها.
- **مرحلة 8:** الاسم بقى **Trisomy**، ألوان وأيقونة جديدة؛ المالك بيشوف نظرة عامة بدل بيانات الأطفال؛ نسخ كتاب الأنشطة؛ تقرير الأخطاء بالنتيجة السابقة وشرح لكل بند؛ صفحة الطفل اتعملت من جديد.
- **مرحلة 9 (الألعاب):** الأخصائي يطلب لعبة لبند في الخطة (3 لـ 6 سنين) ← مسودة ← يراجعها ويعدلها ويوافق ← الطفل يلعب، وكل لعبة بتتسجل محاولة.
- **مرحلة 9b (الأدلة):** تشغيل في الخلفية بيكتب دليل "إزاي أعمل النشاط" لكل نشاط، بزرار إيقاف؛ المركز يوافق على نسخته ويعدلها، والأهل بيشوفوا النسخة الموافق عليها بس.
"""),
 ("diagrams", "الديجرامز", """
53 ديجرام UML متطلعين من الكود، في ريبو الباك تحت `docs/diagrams` (ملفات draw.io وصور وسورس بايثون). الشرح بالعربي والإنجليزي في `docs/diagrams/Trisomy_Diagrams_Explained.html`.
"""),
]

# ---------------------------------------------------------------- 02 frontend module reference
MOD_EN = [
 ("core", "core", """
| Part | Files | Role |
|---|---|---|
| network | `api_client.dart` | dio, Bearer token, timeouts, `Either<Failure,T>` |
| session | `session_cubit.dart`, `me.dart` | sign-in state; `Me` with role, admin, guest, locale, theme; `canEdit`, `canManageCenter` |
| state | `load_cubit.dart` | `LoadCubit<T>`: Loading / Loaded / LoadFailed |
| errors | `failure.dart`, `error_text.dart` | stable codes → translated text |
| share | `share_actions.dart`, `file_saver*`, `file_open*` | ShareableCard; save files; open a file (web) |
| shell | `app_shell.dart` | role-based tabs, rail or bottom bar, guest banner |
| widgets | stepper, focus keeper, password field + mascot, states, avatar, brand, celebration | shared UI |
"""),
 ("assessment", "assessment", """
| Item | Description |
|---|---|
| `AssessmentRepository` | `forChild`, `start`, `get`, `items`, `answer`, `finish`, `cancel`, `errors` |
| Models | `Assessment` (status, totals, domains, readyToFinish), `DomainProgress` (status, counts, consecutiveFails, stopAfter), `AssessmentItem` (itemNo, ages, text, result, isNext, locked), `AnswerOutcome` (justStopped, justCompleted), `ErrorsGroup` |
| `AssessmentEntryPage` | opens the running assessment or starts one; handles `ASSESSMENT_IN_PROGRESS`, `CATALOG_EMPTY`, `GUEST_READ_ONLY` |
| `AssessmentOverviewPage` | header (age, dates, totals), one card per domain, finish / cancel, open the errors report |
| `DomainAssessmentPage` | ordered table, next highlighted, later locked, 48 px answer buttons, undo, in-a-row meter; on stop/complete offers the next open domain or finish + report |
| `ErrorsReportPage` | domain steps (errors, chosen), failed activities with checkboxes, choose all / clear, next domain, send to the weekly plan (1–20, notes) |
| `AssessmentHistoryCard` | on the child's page, newest first |
"""),
 ("catalog", "catalog", """
| Item | Description |
|---|---|
| `CatalogRepository` | `domains`, `setInAssessment`, `activities`, `create`, `update`, `remove`, `preview`, `commit`, `exportFile` |
| `CatalogPage` | domain chips, search, grouped by age; owner: add/edit/delete, include/exclude domain, import, export, template |
| `showActivityDialog` | domain, number (optional), age label, from/to months, Arabic and English text, notes |
| `ImportPreviewPage` | rows with errors/warnings, fix or remove, only problems, replace or merge, save |
"""),
 ("children", "children / staff / platform / profile", """
| Feature | Repository | Pages |
|---|---|---|
| children | `ChildrenRepository` | list, create (stepper), created (credentials), details |
| staff | `StaffRepository` | list, create, details (admin rights, reset, devices, delete with reassignment) |
| platform | `PlatformRepository` | centers, create center (shows backup admin once), accounts |
| profile | `ProfileRepository` | profile view, edit (stepper), contacts editor, devices, change password |
"""),
]
MOD_AR = [
 ("core", "الأساس (core)", """
- `ApiClient`: الاتصال بالسيرفر.
- `SessionCubit`: حالة الدخول، والضيف، والخروج.
- `LoadCubit`: نفس الحالات لكل شاشة.
- `ShareableCard`: نسخ ولقطة وتنزيل وإرسال وطباعة.
- الـ shell: التابات حسب نوع الحساب.
"""),
 ("assessment", "التقييم", """
- `AssessmentEntryPage`: بتفتح التقييم الشغال أو بتبدأ واحد جديد.
- `AssessmentOverviewPage`: كارت لكل مجال، وزرار إنهاء أو إلغاء، وقايمة "ما قدرش يعمله".
- `DomainAssessmentPage`: الجدول بالترتيب. النشاط الجاي متعلّم، واللي بعده مقفول. فيه زرارين "يقدر" و"ما يقدرش" وزرار تراجع، ولما المجال يقف بيعرض المجال اللي بعده أو "خلّص وافتح التقرير".
- `ErrorsReportPage`: المجالات خطوات فوق، وأنشطة المجال المختار بـ checkbox، و"ابعت للخطة الأسبوعية".
- `WeeklyPlanPage` و`WeeklyPlansCard`: الخطة ككارت تتشارك، وولي الأمر بيعلّم عمله / ما عملهوش، والأخصائي بيأكّد أتقنه / لسه.
- `DashboardPage` و`SchedulePage` و`ChildCycleCard`: لوحة المتابعة، والجلسات أسبوع أسبوع، وكارت الدورة في صفحة الطفل.
- `NotificationsPage` و`ActivityLogPage` و`SearchPage`: الإشعارات، والسجل، والبحث.
"""),
 ("catalog", "الأنشطة", """
- `CatalogPage`: المجالات والبحث، والإضافة والتعديل والحذف للمالك بس.
- `ImportPreviewPage`: مراجعة كل سطر قبل الحفظ، والاختيار بين استبدال الكل أو إضافة وتحديث.
"""),
 ("children", "الأطفال والأخصائيين والمنصة والبروفايل", """
- الأطفال: القايمة والإضافة وكارت الدخول وصفحة الطفل.
- الأخصائيين: الإضافة وصلاحية الأدمن وإعادة كلمة السر والأجهزة.
- المنصة: المراكز والحسابات.
- البروفايل: البيانات ووسائل التواصل والأجهزة وكلمة السر.
"""),
]

# ---------------------------------------------------------------- 03 backend overview
BE_EN = [
 ("what", "Overview", """
Node.js 22 + **NestJS 11** + **PostgreSQL 16** through the `pg` driver with parameterised SQL.

| Item | Value |
|---|---|
| TypeScript files in `src` / lines | 94 / 8,709 |
| Controllers / services / routes | 15 / 20 / 97 |
| Migrations / tables | 10 / 24 |
| Stable error codes | 43 |
| Unit tests | 54 in 8 files (all pass, 2026-12-16) |
"""),
 ("layers", "Layers", """
- `configure-app.ts`: `/api` prefix, helmet, CORS from `CLIENT_URL`, `ValidationPipe` (whitelist + transform), `AllExceptionsFilter`. Used by `main.ts` **and** the e2e tests.
- Guards: global `AuthGuard` (JWT → session → user reloaded from DB; guest read-only; suspended center), `@Roles`, `@CenterAdminOnly`, `@Public`, throttling.
- Controllers → services → `DbService` (`one`, `many`, `exec`, `tx`) → PostgreSQL.
- Pure rules in `src/common/portage/` (`assessment-rules`, `catalog-rules`, `csv`, `xlsx`), unit-tested.
"""),
 ("modules", "Modules", """
| Module | Responsibility |
|---|---|
| auth | login, guest login, logout, me, change password, sessions |
| accounts | create users, hash passwords (bcrypt 10), usernames, contacts, sessions |
| profile | read/update own or managed profiles, contacts, photo |
| children | children of a center or a specialist, reset password, reassign, devices |
| staff | specialists, admin rights, delete with reassignment |
| platform | centers, backup admin, all accounts, move, status |
| catalog | domains, activities CRUD, import preview/commit, export, template |
| assessments | start, view, items, answer, finish, cancel, errors |
| weekly-plans | create a plan from the errors report, list / read plans, guardian home marks, specialist re-test and mastery |
| cycles | child cycle, start locks, weekly sessions (record / move / notes), dashboard and its layout |
| notifications | in-app notifications written in the event's transaction, merged while unread |
| activity-log | center activity log (admins, owner) and a child's history |
| audit | append-only log |
| bootstrap | owner, catalog seed, showcase (guest), demo (dev only) |
| health | `GET /api/health` |
"""),
 ("tenancy", "Multi-center isolation", """
- Every tenant row has `center_id`; indexes start with it.
- Composite FKs: `children(center_id, specialist_id) → users(center_id, id)`; `assessments(center_id, child_id) → users(center_id, id)`.
- Access checks answer **404** for other centers and for children the caller may not see.
- The JWT carries only `sub` and `sid`; role, center, admin flags come from the DB on each request.
"""),
 ("assess", "Assessment engine", """
- **Start:** snapshot of activities of included domains with `age_from <= child age` and `age_from < 36`; one `in_progress` per child (partial unique index).
- **Answer:** transaction + `SELECT … FOR UPDATE` on the assessment; `checkAnswer` (in order, change allowed, clear only last, nothing after stop); `evaluateDomain` (stop at 10 fails in a row).
- **Finish:** all domains stopped/completed → `completed` (locked).
"""),
 ("security", "Security", """
| Concern | Measure |
|---|---|
| Passwords | bcrypt; 5 failures → 10-minute lock; same error for all failures |
| Sessions | per device, max 5, 12 h staff / 90 days child, remote sign-out |
| Rate limits | login 20 / 15 min, guest 30 / 15 min, global 300 / min |
| Files | type from bytes, 10 MB import / 2 MB photo, CSV formula-injection guard |
| Audit | append-only table (trigger) |
| Secrets | env vars only; `.env` git-ignored; licensed CSV in `seed-private/` |
"""),

 ("phases789", "Phases 7 to 9b on the server", """
- **0007_dev_team:** `dev_team`, `dev_team_photos`; module `dev-team` (5 routes, read public, write owner).
- **0008:** `catalog_versions` (every import kept, restore any version), `skill_acquisitions` (specialist-verified mastery), reassessment fields; `GET /platform/overview`; the owner no longer reaches children's clinical routes.
- **0009_language_games:** `language_games` (draft / approved / archived), `language_game_attempts`, notification `game_ready`; module `language-games` (7 routes).
- **0010_activity_guides:** `activity_guides` (current / replaced), `center_guides`, `guide_jobs` (running / done / stopped / failed); module `activity-guides` (7 routes).
"""),
 ("ai", "Generative AI", """
- `AiProvider` (`src/ai/ai.provider.ts`) is the only door to a model: plain `fetch` to the Anthropic Messages API, JSON-schema answers; `AI_PROVIDER` = `anthropic` | `fake` (refused in production) | empty (features hidden, `503 AI_UNAVAILABLE`).
- Settings: `AI_API_KEY`, `AI_MODEL` (default `claude-sonnet-5-5`), `AI_API_VERSION`, `AI_BASE_URL`, `AI_DAILY_LIMIT` (40 games per center per day), `AI_GUIDES_DAILY_LIMIT` (300 guides per day).
- Every answer goes through `validateGame()` / `validateGuide()` and is saved as a draft; a person approves before a family sees it. Only activity text, age stage and game type (and the child's age in months) are sent.
"""),
 ("deploy", "Deployment", """
Oracle Cloud VM (ARM64), Docker Compose in `deploy/oracle`: `portage-db` (postgres:16-alpine), `portage-api` (node:22-alpine, :5000), `portage-web` (Caddy with the Flutter web build). The existing shared Caddy terminates HTTPS and routes `/api/*` to the API. Public address: `https://portage.80-225-67-203.sslip.io`.
"""),
]
BE_AR = [
 ("what", "نظرة عامة", """
السيرفر مكتوب بـ NestJS على Node.js، والداتابيز PostgreSQL. فيه 97 route، و 24 جدول، و 43 كود خطأ ثابت.
"""),
 ("layers", "الطبقات", """
- `configureApp`: الإعدادات العامة. هي نفسها في التشغيل الحقيقي وفي الاختبارات.
- الحارس `AuthGuard`: بيتأكد من التوكن والجلسة، وبيقرأ صلاحيات المستخدم من الداتابيز مع كل طلب.
- الـ controller بيستلم الطلب، والـ service فيها القواعد، و `DbService` بيكلّم الداتابيز.
"""),
 ("tenancy", "عزل المراكز", """
- كل صف في الداتابيز عليه رقم مركزه.
- الداتابيز نفسها بترفض إن طفل يتربط بأخصائي من مركز تاني.
- أي محاولة توصل لبيانات مركز تاني بترجع 404، علشان ما يبانش إن البيانات دي موجودة أصلًا.
"""),
 ("assess", "التقييم", """
- أول ما التقييم يبدأ بتتعمل نسخة ثابتة من الأنشطة لحد سن الطفل، بحد أقصى 36 شهر.
- الإجابات بالترتيب، وتقدر تعدّل إجابة قديمة، وتمسح آخر إجابة بس.
- المجال بيقف بعد 10 "ما يقدرش" ورا بعض، والسيرفر هو اللي بيطبّق القاعدة دي.
"""),
 ("security", "الأمان", """
- كلمات السر متخزنة بـ bcrypt. بعد 5 محاولات غلط الحساب بيتقفل 10 دقايق.
- كل جهاز ليه جلسة، وتقدر تخرّجه من بعيد.
- فيه سجل للعمليات محدش يقدر يعدّل فيه.
"""),

 ("phases789", "المراحل 7 لـ 9b في السيرفر", """
- **0007:** جداول فريق التطوير، وموديول `dev-team` (5 routes: القراءة للكل، والتعديل للمالك).
- **0008:** `catalog_versions` (كل استيراد بيتحفظ نسخة وتقدر ترجعله)، و`skill_acquisitions` (المهارة اللي الأخصائي أكدها)، وبيانات إعادة التقييم؛ والمالك بقى بيشوف نظرة عامة بس.
- **0009:** الألعاب اللغوية ومحاولات اللعب، وإشعار `game_ready`.
- **0010:** أدلة الأنشطة، ونسخة كل مركز، وشغلانة التوليد في الخلفية.
"""),
 ("ai", "الذكاء الاصطناعي", """
- كلاس واحد `AiProvider` هو اللي بيكلم الموديل (Claude Sonnet 5.5) بـ `fetch` عادي، والرد لازم يطابق JSON schema.
- لو `AI_PROVIDER` مش متحدد الميزة بتستخبى؛ و`fake` للتطوير والتيست بس.
- فيه حد يومي (40 لعبة لكل مركز، 300 دليل للمنصة)، وكل رد بيتراجع بكود وبعدين بإنسان قبل ما يوصل للأهل. ومفيش أسماء أو صور أو تواريخ ميلاد بتتبعت.
"""),
 ("deploy", "الرفع على السيرفر", """
سيرفر Oracle Cloud، و Docker Compose فيه 3 containers: الداتابيز، والـ API، وCaddy بيقدم نسخة الويب. الـ Caddy المشترك بيعمل HTTPS ويبعت `/api/*` للـ API. العنوان: `https://portage.80-225-67-203.sslip.io`.
"""),
]

# ---------------------------------------------------------------- 04 API reference
NOTES = {
 "POST /api/auth/login": "`{ identifier, password, deviceId?, deviceName?, platform? }` → `{ token, expiresAt, deviceId, user }`",
 "POST /api/auth/guest": "`{ deviceId?, deviceName?, platform? }` → same as login, 24 h, read-only",
 "POST /api/children": "`{ fullName, ageYears, ageMonths?, phone?, nameEn?, specialistId?, centerId? }` → child + username + default password",
 "POST /api/children/:id/assessments": "start; 409 `ASSESSMENT_IN_PROGRESS` with `fields.assessmentId`; 409 `CATALOG_EMPTY`",
 "PUT /api/assessments/:id/items/:itemId": "`{ result: pass|fail|null }` → `{ domain, justStopped, justCompleted, readyToFinish }`",
 "POST /api/assessments/:id/finish": "409 `ASSESSMENT_NOT_READY` until every domain is stopped/completed",
 "POST /api/catalog/import/preview": "multipart `file` (xlsx, csv, pdf; ≤ 10 MB) → rows with errors/warnings; saves nothing",
 "POST /api/assessments/:id/weekly-plans": "`{ itemIds (1..20 failed items), weekStart?, notes? }` → 201 plan grouped by domain; archives the previous active plan; 409 ASSESSMENT_NOT_READY, 400 PLAN_ITEMS_INVALID",
 "GET /api/children/:id/weekly-plans": "the child's plans, newest first; the child account reads its own",
 "GET /api/weekly-plans/:id": "one plan grouped by domain",
 "POST /api/catalog/import/commit": "`{ mode: replace|merge, rows }` → `{ inserted, updated, removed }`",
 "GET /api/catalog/export": "`?format=xlsx|csv`",
 "GET /api/catalog/template": "`?format=xlsx|csv`",
 "POST /api/platform/centers": "creates center + main admin + hidden backup admin (password shown once)",
 "DELETE /api/staff/:id": "409 `SPECIALIST_HAS_CHILDREN` unless `reassignToId` is given",
}
rows = "\n".join(f"| {m} | `{p}` | {a} | {NOTES.get(f'{m} {p}', '')} |" for m, p, a in ROUTES)
API_EN = [
 ("conv", "Conventions", """
Base `/api`. JSON. `Authorization: Bearer <token>` except public routes. Errors: `{ statusCode, code, message, fields }`.

| Code | Status | Meaning |
|---|---|---|
| VALIDATION_FAILED / INVALID_ID | 400 | bad input |
| INVALID_CREDENTIALS | 401 | any failed sign-in |
| UNAUTHORIZED | 401 | no / expired / revoked session |
| FORBIDDEN | 403 | role not allowed |
| GUEST_READ_ONLY | 403 | guest tried to change something |
| NOT_FOUND | 404 | missing or not visible (other center) |
| DUPLICATE_VALUE | 409 | unique value taken |
| ASSESSMENT_IN_PROGRESS / LOCKED / NOT_READY, ANSWER_OUT_OF_ORDER, DOMAIN_STOPPED, CATALOG_EMPTY | 409 | assessment rules |
| IMPORT_PARSE_FAILED, PDF_NOT_AVAILABLE | 400 | import |
| PLAN_ITEMS_INVALID | 400 | weekly plan selection (empty, more than 20, or not failed) |
| PLAN_ARCHIVED | 409 | home mark on a plan replaced by a newer one |
| ASSESSMENT_NOT_DUE / CHILD_TOO_YOUNG / CHILD_TOO_OLD | 409 | start locks (cycle, ages 2-36 months) |
| SESSION_IN_FUTURE / SESSIONS_EXIST | 409 | sessions |
| TOO_MANY_REQUESTS | 429 | rate limit |
"""),
 ("routes", f"All {len(ROUTES)} routes", "| Method | Path | Access | Notes |\n|---|---|---|---|\n" + rows),
]
API_AR = [
 ("conv", "القواعد", """
كل المسارات بتبدأ بـ `/api`. أي طلب لازم يكون معاه التوكن، ماعدا الدخول، والدخول كضيف، وفحص السيرفر (health). الخطأ بيرجع دايمًا بنفس الشكل، وفيه `code` ثابت بيترجمه التطبيق.
"""),
 ("routes", "المسارات", "الجدول الكامل في التاب الإنجليزي. أهم المسارات:\n\n- `POST /api/auth/login` الدخول.\n- `POST /api/children` إضافة طفل.\n- `POST /api/children/:id/assessments` بداية تقييم.\n- `PUT /api/assessments/:id/items/:itemId` إجابة نشاط.\n- `POST /api/catalog/import/preview` مراجعة ملف الأنشطة.\n"),
]

# ---------------------------------------------------------------- 05 setup guide
RUN = open(os.path.join(HERE, "..", "RUN-LOCAL.md"), encoding="utf-8").read()
def sect(title):
    import re
    m = re.search(r"## " + re.escape(title) + r"\n(.*?)(?=\n## |\Z)", RUN, re.S)
    return m.group(1) if m else ""
SETUP_EN = [
 ("ports", "Ports and folders", """
| What | Value |
|---|---|
| API | `http://localhost:5000/api` |
| App (web) | `http://localhost:8090` |
| PostgreSQL (Docker `portage-dev-db`) | host port **5433** |
| Folder | `~/Downloads` (Ubuntu) · `%USERPROFILE%\\Downloads` (Windows) |
| Activities file | `Downloads/portage_activities.csv` → copied to `seed-private/` |
"""),
 ("win", "Windows (cmd)", sect("Windows (cmd)")),
 ("ubuntu", "Ubuntu (bash)", sect("Ubuntu (bash)")),
 ("trouble", "Common problems", """
| Message | Cause | Fix |
|---|---|---|
| `password authentication failed for user "portage"` | another project's Postgres answers on the port, or an old volume | Portage uses host port 5433; run `node scripts/setup-local.mjs` (moves `.env` to 5433) and `docker compose up -d` |
| `Address already in use` on 8080 | another container uses 8080 | the app runs on **8090** |
| "Cannot reach the server" in the app | API stopped, app built without `env/dev.json`, or page opened from another origin | start the API; run/build with `--dart-define-from-file=env/dev.json`; open exactly `http://localhost:8090` |
| `.env: not found` | `.env` not created | `node scripts/setup-local.mjs` |
| Activities list empty | file not in `seed-private/` | put `portage_activities.csv` in Downloads, run setup again, restart; or import from the app |
| `This application is not configured to build on the web` | missing `web/` folder (old checkout) | `git pull` (the folder is in the repo now) |
"""),
]
SETUP_AR = [
 ("ports", "البورتات والفولدرات", """
- السيرفر على 5000، والتطبيق على 8090، والداتابيز على 5433.
- المشروع وملف الأنشطة دايمًا في فولدر Downloads.
"""),
 ("win", "ويندوز", sect("Windows (cmd)")),
 ("ubuntu", "أوبونتو", sect("Ubuntu (bash)")),
 ("trouble", "مشاكل بتتكرر", """
- **"password authentication failed":** فيه داتابيز مشروع تاني ماسك نفس البورت. شغّل `node scripts/setup-local.mjs`.
- **"Address already in use":** البورت مشغول. التطبيق بقى على 8090.
- **"مش قادرين نوصل للسيرفر":** اتأكد إن السيرفر شغال، وإنك شغّلت التطبيق بملف `env/dev.json`، وإنك فاتح `http://localhost:8090` بالظبط.
"""),
]

# ---------------------------------------------------------------- 06 credentials reference
CRED_EN = [
 ("warn", "Read first", """
**No real password is written here.** Real values live only in each machine's `.env` (git-ignored) or are shown once by the app. Change every default before any real use. `node scripts/credentials-page.mjs` builds a local page with this machine's values (git-ignored).
"""),
 ("accounts", "Default accounts", """
| Account | Username | Password | Where it comes from |
|---|---|---|---|
| Platform owner (hidden) | `PLATFORM_OWNER_USERNAME` | `PLATFORM_OWNER_PASSWORD` | `.env`, first start only |
| Main admin of a new center | chosen when the center is created (default `admin-<code>`) | chosen or generated, shown once | platform owner screen |
| Backup admin of a center (hidden) | `sys-<code>` | generated, shown once | platform owner screen |
| New child | name + 3 letters (shown on the card) | `CHILD_DEFAULT_PASSWORD` (default `123@portage`) | specialist screen |
| Guest | button "Explore as a guest" | none (random, unknown) | showcase center |
| Development demo (only with `SEED_DEMO=true`, refused in production) | `admin-demo`, `sys-demo`, `dr-demo`, `ahmeddemo` | dev-only values in `seed.service.ts` | local machines only |
"""),
 ("settings", "Security settings to review before going live", """
- `JWT_SECRET`: random, ≥ 32 characters, different per environment.
- `CHILD_DEFAULT_PASSWORD`: change from the default; guardians should change it at first sign-in.
- `SEED_DEMO=false`, `GUEST_ENABLED` as decided, `CLIENT_URL` = the real web address only.
- Rotate any secret that was ever pasted in a chat or a file.
"""),
]
CRED_AR = [
 ("warn", "اقرا الأول", """
**مفيش أي كلمة سر حقيقية مكتوبة هنا.** القيم الحقيقية موجودة في ملف `.env` على كل جهاز، أو بتظهر مرة واحدة في التطبيق. غيّر كل القيم الافتراضية قبل الاستخدام الحقيقي.
"""),
 ("accounts", "الحسابات", """
- **مالك المنصة:** من ملف `.env`، وبيتعمل أول تشغيل بس.
- **مدير المركز والأدمن الاحتياطي:** كلمة السر بتظهر مرة واحدة وقت إنشاء المركز.
- **الطفل:** كلمة السر الافتراضية لحد ما ولي الأمر يغيّرها.
- **الضيف:** من زرار "استكشف كضيف".
- **الحسابات التجريبية (`dr-demo` وغيرها):** على أجهزة المطورين بس، والسيرفر بيرفضها في الإنتاج.
"""),
]

PAGES = [
 dict(fname="01-frontend-overview.html", title="Smart Portage · Frontend overview", en=FE_EN, ar=FE_AR),
 dict(fname="02-frontend-module-reference.html", title="Smart Portage · Frontend module reference", en=MOD_EN, ar=MOD_AR),
 dict(fname="03-portage-backend-overview.html", title="Smart Portage · Backend overview", en=BE_EN, ar=BE_AR),
 dict(fname="04-portage-backend-api-reference.html", title="Smart Portage · API reference", en=API_EN, ar=API_AR),
 dict(fname="portage-backend-setup-guide.html", title="Smart Portage · Setup and run guide", en=SETUP_EN, ar=SETUP_AR),
 dict(fname="portage-credentials-reference.html", title="Smart Portage · Accounts and credentials reference", en=CRED_EN, ar=CRED_AR),
]

# ---------------------------------------------------------------- Arabic explanation of the book
BOOK_AR = [
 ("short", "المشروع في دقيقة", """
**Smart Portage** منصة لمراكز تأهيل أطفال متلازمة داون اللي بتشتغل بطريقة البورتاج.

- **المركز:** بيضيف الأخصائيين بتوعه.
- **الأخصائي:** بيعمل حساب لكل طفل، وولي الأمر بيستخدم الحساب ده في البيت.
- **التقييم:** الأخصائي بيقيّم الطفل على أنشطة دليل البورتاج، مجال مجال وبالترتيب، والسيرفر بيوقّف المجال بعد 10 "ما يقدرش" ورا بعض.
- **الخطة:** من تقرير الأخطاء الأخصائي بيختار أنشطة الخطة الأسبوعية، وولي الأمر بيعلّم عمل إيه في البيت، والأخصائي بيأكّد اللي اتقنه.
- **الدورة:** تقييم كل شهرين للأطفال من شهرين لـ 3 سنين، و8 جلسات أسبوعية بتتعمل لوحدها، ولوحة متابعة وإشعارات وسجل.

الكتاب 7 فصول، وفيه 37 شكل و27 جدول، وحوالي 95 صفحة. وفيه ملف لوحده للفصلين 2 و3.
"""),
 ("ch1", "الفصل 1: المقدمة", """
الفصل ده بيجاوب على: إحنا بنعمل إيه، وليه؟

- **الملخص:** منصة متعددة المراكز، وتطبيق Flutter بيكلّم سيرفر NestJS وPostgreSQL.
- **الخلفية:** متلازمة داون منتشرة في مصر، والتدخل المبكر مهم. وطريقة البورتاج اتعملت سنة 1969 للتعليم في البيت.
- **المشكلة:** الشغل لسه ورق وExcel، والقاعدة بتتعد بالعين، ومفيش خصوصية ولا حساب للأهل.
- **المميزات:** الحسابات، والأمان، والكتالوج، والتقييم، وتقرير الأخطاء والخطة ومتابعتها، والدورة والجلسات، ولوحة المتابعة، والإشعارات والسجل، والضيف، والواجهة العربي.
- **الأهداف والحدود:** إيه اللي اتعمل وإيه اللي لسه، زي Part 2 والتذكير والـ push وقراءة PDF.
- **أصحاب المصلحة، والمشاكل وحلولها، والتقنيات المستخدمة.**
"""),
 ("ch2", "الفصل 2: الدراسات السابقة", """
- **طريقة البورتاج:** المجالات والأعمار، وليه الترتيب مهم، وليه النتيجة قايمة مش درجة.
- **أنظمة شبيهة:** الورق، وExcel، وCentralReach، وCatalyst، وبرامج العيادات، وتطبيقات الرسائل. وكل واحد فيه إيه ناقص.
- **Multi-tenant:** ليه اخترنا داتابيز واحدة، وكل صف عليه رقم مركزه، والداتابيز نفسها بتمنع الخلط بين المراكز.
- **التقنيات:** Flutter وCubit وNestJS وPostgreSQL وJWT مع جلسات على السيرفر، وOWASP.
- **الأداء:** الحِمل بسيط، فركزنا على الصحة والبساطة.
"""),
 ("ch3", "الفصل 3: دراسة السوق", """
- مين ممكن يستخدمه: مراكز خاصة، وجمعيات، ووحدات تدخل مبكر في المستشفيات، والأسر.
- مقارنة بين الورق، والبرامج العالمية، وSmart Portage.
- الفجوة اللي في السوق: مفيش منصة عربي مبنية على البورتاج.
- تحليل SWOT، ونموذج التشغيل SaaS. والتسعير لسه ما اتحددش.
"""),
 ("ch4", "الفصل 4: التحليل والتصميم", """
ده أكبر فصل، وفيه كل الرسومات.

- **نموذج العمل:** incremental، يعني كل مرحلة feature كاملة وبعدين مراجعة (9 مراحل + 9b لحد دلوقتي).
- **المتطلبات:** 50 متطلب وظيفي (FR) و14 غير وظيفي (NFR).
- **المستخدمين والصلاحيات:** جدول بيوضّح مين يقدر يعمل إيه، ومنها علامة البيت والتأكيد والجلسات والبدء بدري ولوحة المتابعة والسجل.
- **قصص المستخدم:** 32 قصة، وكل واحدة مربوطة بالمتطلب بتاعها.
- **الرسومات (37):**
  - use case لكل دور.
  - class للبيانات والخدمات والتطبيق.
  - sequence للدخول، وإنشاء الطفل، والإجابة، والاستيراد، والضيف، والخطة، والمتابعة، والإشعار.
  - activity وstate للتقييم والحساب والخطة ونشاط الخطة والدورة والجلسة.
  - DFD بالـ 3 مستويات.
  - ERD (الحسابات، والتقييم والخطط، والجلسات والإشعارات).
  - المعمارية، والطبقات، والنشر، وعزل المراكز.
- **قاموس البيانات:** شرح الـ 24 جدول.
- **جدول التتبع:** كل متطلب متنفذ فين في الكود.
"""),
 ("ch5", "الفصل 5: التنفيذ", """
- **حجم الكود:**
  - السيرفر: 94 ملف، و8,709 سطر، و97 route.
  - التطبيق: 119 ملف، و15,993 سطر، و16 feature.
- **السيرفر:** إزاي بيبدأ، والداتابيز، والدخول والجلسات والـ guards، والحسابات، والكتالوج، ومحرك التقييم، والضيف، والخطة ومتابعتها (masteryChange)، والدورة والجلسات وأقفال البدء، ولوحة المتابعة، والإشعارات والسجل، والأخطاء.
- **التطبيق:** التقسيمة، والجلسة والتنقل، والفورمز والمشاركة، ودبدوب الجودة، وشاشات الأنشطة والتقييم والتقرير والمتابعة والدورة ولوحة المتابعة والإشعارات والسجل والبحث، والترجمة.
- **الأمان:** جدول فيه كل تهديد وإزاي اتعالج.
- **النشر:** اللي اتعمل على جهاز التطوير، والبورتات (5000 و8090 و5433).
"""),
 ("ch6", "الفصل 6: الاختبار", """
- **67 حالة اختبار (T-01 لحد T-67):**
  - 54 unit test اتشغلوا ونجحوا (16-12-2026).
  - 19 e2e متكتبين ولسه ما اتشغلوش.
  - 5 يدوي اتعملوا (منهم الـ migrations وتجميع الإشعارات على PostgreSQL).
  - 6 لسه مخطط ليهم.
- **النتايج:** التشغيل الحقيقي كشف تعارض البورتات واتصلّح، وكل الـ migrations اتطبقت.
- **الحدود المعروفة:** مكتوبة في الفصل بصراحة (منها إن كود المراحل 4 لـ 6 في التطبيق لسه ما اتعملهوش flutter analyze).
"""),
 ("ch7", "الفصل 7: الخاتمة والمستقبل", """
- اللي اتعمل: الحسابات، والجلسات، والعزل، والكتالوج، ومحرك التقييم، والضيف، وتقرير الأخطاء والخطة ومتابعتها، والدورة والجلسات والأقفال، ولوحة المتابعة، والإشعارات والسجل والبحث.
- اللي جاي: التذكير والـ push، وإعدادات الدورة لكل مركز، وPart 2 والـ AI، وقراءة PDF، واختيار الملفات على الموبايل، وتأكيد التليفون، والاستضافة، وCI.
"""),
 ("app", "الملاحق والمراجع", """
- **ملحق A:** كل الـ 97 route وصلاحية كل واحد.
- **ملحق B:** البيانات اللي بتتعمل أوتوماتيك، والإعدادات.
- **ملحق C:** قاموس المصطلحات.
- **المراجع:** 15 مرجع بصيغة IEEE، منها مشروع البورتاج، ودراسات متلازمة داون في مصر، وتوثيق التقنيات.
"""),
 ("how", "إزاي تذاكر الكتاب", """
- **الأول:** اقرا الفصل 1 والفصل 4.1، علشان تفهم المتطلبات والصلاحيات.
- **بعدين الرسومات:** use case، وsequence الإجابة على نشاط (الشكل 4.11)، وERD.
- **بعدين:** الفصل 5.2.6، محرك التقييم، لأنه قلب المشروع.
- **وفي الآخر:** الفصل 6، علشان تعرف إيه اللي اتشغل وإيه اللي لسه، وده بيتسأل عليه كتير.
- **ملف أسئلة المناقشة** فيه 309 سؤال بإجابات قصيرة.
"""),
]
PAGES.append(dict(fname="Portage_Book_Explained_AR.html", title="شرح كتاب Smart Portage بالعربي", en=None, ar=BOOK_AR, rtl_only=True))
