# 04. Flutter architecture (mobile + web + desktop)

One codebase for Android, iOS, Web and Windows. The structure is the one shared by SalesERP, CS Gawda, MedRep, Ordira-Flutter and Ardi: **feature-first + Cubit + get_it + dio + dartz**.

## 1. Folder layout (`Portage_Flutter1`)

```
lib/
├── main.dart                     bootstrap: storage, DI, error zone, runApp
├── my_app.dart                   MaterialApp.router, locale, theme, builders (FocusKeeper, EnterSubmitScope, UiScale)
├── core/
│   ├── network/                  api_service.dart (interface) · dio_consumer.dart · interceptors (token, refresh, locale, idempotency)
│   │                             live_events.dart (SSE) · api_constants.dart · api_base.dart (base URL resolution)
│   ├── offline/                  offline_api_service.dart (decorator) · offline_store · outbox/offline_sync · offline_login · retry_hub
│   ├── auth/                     auth_session.dart · session_expiry.dart · app_permissions.dart · app_modules.dart · idle_logout.dart
│   ├── di/                       service_locator.dart (`sl<>`)
│   ├── errors/                   failure.dart · app_exception.dart · error_text.dart (code → localized message)
│   ├── helper/                   base_repository.dart (safeCall → Either) · list_cubit · paged_cubit · load_cubit
│   ├── cache/                    app_storage_prefs (get_storage) · secure_storage_service · ui_layout_prefs · profile_photo_notifier
│   ├── theme/                    app_colors (tokens, getters not const) · business_palette · app_theme (light/dark) · app_font · ui_scale
│   ├── feedback/                 celebration · tones (generated) · alert (web/stub) · notification_center · app_snack_bar
│   ├── shell/                    app_shell (sidebar groups / rail / bottom tabs + More) · app_top_bar · offline_banner
│   ├── router/                   routes_name · app_router (deep links, F5 keeps page)
│   ├── utils/                    arabic_normalizer · auto_direction · responsive · format (money/date ar-EG latin digits) · device_info
│   │                             files/ (pick, camera_pick, save io/web) · geo/ (location io/web)
│   └── widgets/                  focus_keeper · password_mascot · app_password_field · app_text_field · enter_submit_scope
│                                 draft_controller · floating_save · form_stepper · step_path · picker_field · choice_chips
│                                 select_all · bulk_add · image_editor · confirm_dialog · credentials_dialog · empty_state
│                                 skeleton · error_view · explain_note · language_switcher · theme_mode_switcher · font_pair_switcher
│                                 brand_logo · business_animations
├── features/<feature>/
│   ├── data/        models · data sources · repositories (impl wraps safeCall → Either<Failure,T>)
│   ├── domain/      entities · repository interfaces (only when useful)
│   └── presentation/cubit · views · widgets
└── l10n/            app_ar.arb · app_en.arb (generated from one source)
tool/
├── l10n/            strings.py → gen.py → ARB + check (missing, duplicate, hard-coded)
├── guide/           data.py → in-app guide + docs/Sidebar-Guide.html
├── build_web.sh     web build with --dart-define(-from-file)
└── build_apk.sh <API_URL>
env/                 dev.json · prod.example.json (prod.json git-ignored)
web/                 index.html (+ splash element), vercel.json, firebase-messaging-sw.js (if push)
assets/              images/branding_logo.png, models/mobilefacenet.tflite (face), fonts
```

## 2. Conventions

- **State:** one Cubit per screen with immutable states (`initial / loading / loaded / error`), `equatable`.
- **Errors:** repositories never throw to the UI; they return `Either<Failure, T>` (`dartz` with `show Either, Unit, unit`). The server's `code` becomes a localized message.
- **DI:** `get_it` (`sl<ApiService>()`); register the `OfflineApiService` decorator **over** `DioConsumer`, so no screen changes when offline support is added.
- **Base URL:** `--dart-define=API_BASE_URL` → same origin on web → saved setting ("server address" screen for testing). Dio reads it on every request.
- **Intl:** `import 'package:intl/intl.dart' hide TextDirection;`
- **Lints:** `flutter analyze` clean; use `initialValue` + `key` (not deprecated `value`) on form fields; `withValues()` not `withOpacity()`; no l10n key that clashes with a class member (`code` broke `AppLocalizations.code` in Ordira).
- **Colours:** tokens only in `app_colors.dart`; getters, not `const`, because of theme/tenant colours.
- **Navigation:** `replace` where possible; F5 on web restores the route; Esc = back.
- **Text direction:** `AutoDirection` on inputs; phone/email/URL LTR.
- **Files on web:** share/print passes **bytes**; Web Share API on web.

## 3. Core widgets and services to port (with source file)

| Widget / service | What it solves | Port from |
|---|---|---|
| `FocusKeeper` | Desktop/web keyboard-language switch steals focus → restore last text field | `FluterSalesERP/lib/core/widgets/focus_keeper.dart` |
| `AppPasswordField` + `PasswordMascot` | Show/hide eye, own `FocusNode`, bear that covers/peeks | `gawdatest/.../app_password_field.dart`, `FluterSalesERP/.../password_mascot.dart`, `ordira/flutter/.../password_mascot.dart` |
| `AutoDirection` / `AutoDirText` | RTL/LTR per content | `FluterSalesERP/lib/core/utils/auto_direction.dart` |
| `EnterSubmitScope` | Enter → next field / primary button; Esc → back | `gawdatest/.../enter_submit_scope.dart` |
| `DraftController` | Keep unsaved text when a form closes | `gawdatest/.../draft_controller.dart` |
| `Celebration` | Confetti on milestones, no package | `gawdatest/.../celebration.dart`, `ardi/flutter/lib/core/feedback/celebration.dart` |
| `IdleLogout` | Auto sign-out + farewell notice | `gawdatest/.../core/services/idle_logout.dart` |
| `OfflineLogin` | PBKDF2 verifier, 30 days, off on web | `gawdatest/.../core/offline/offline_login.dart` |
| `OfflineApiService` | GET cache + write outbox + replay headers | `gawdatest/.../core/offline/*`, `FluterSalesERP/lib/core/offline/*` |
| `SessionExpiry` | 401 → clear session → login (face enrolments untouched) | both |
| Face login | Camera + ML Kit + liveness + MobileFaceNet | `gawdatest/.../features/face_login/**` |
| `ProfilePhotoNotifier` | Avatars refresh after upload | `gawdatest/.../core/cache/profile_photo_notifier.dart` |
| `LanguageSwitcher`, `ThemeModeSwitcher`, `FontPairSwitcher` | Persisted preferences | `FluterSalesERP/lib/core/widgets/*` |
| `ui_scale.dart` | One knob for sizes | `gawdatest/.../core/utils/constants/ui_scale.dart` |
| `BusinessPalette`, `AppTheme` | Per-role/tenant colours, real dark mode | `FluterSalesERP/lib/core/utils/theme/*`, `ardi/flutter/lib/core/theme/palette.dart` |
| `FormStepper`, `step_path`, `FloatingSave`, `fieldDeco` | Long forms that validate all steps | `FluterSalesERP/lib/core/widgets/*`, `mandobitest/medrep_pro` |
| `BulkAdd`, `SelectAllChip`, `MultiSelectChips` | Bulk input and selection | `FluterSalesERP/lib/core/widgets/*` |
| `ImageEditor`, `camera_pick` | Crop/rotate/zoom, camera on web+mobile | `FluterSalesERP/lib/core/widgets/image_editor.dart`, `core/utils/files/*` |
| `tones.dart` + `notify_alert` | Generated sounds | `FluterSalesERP/lib/core/utils/alert/*` |
| `live_events.dart` | SSE client with reconnect | `ordira/flutter/lib/core/network/live_events.dart` |
| `business_animations.dart`, `motion.dart` | Calm motion, reduce-motion aware | SalesERP, Ardi |
| `brand_logo.dart` | Amer And Mannona AM vector logo | `FluterSalesERP/lib/core/widgets/brand_logo.dart` |
| `undo_stack.dart` | Undo/redo in long forms | `gawdatest/.../core/undo/undo_stack.dart` |

## 4. Packages (union of the projects; each new one still needs approval)

| Package | Use | Seen in |
|---|---|---|
| flutter_bloc, equatable | Cubits | all |
| get_it | DI | all |
| dio | HTTP | all |
| dartz | Either | all |
| flutter_secure_storage, get_storage | tokens / prefs | all |
| intl, flutter_localizations | l10n | all |
| flutter_screenutil | scaling | SAL, GAW |
| google_fonts | font pairs (or bundle fonts) | SAL, GAW |
| url_launcher | WhatsApp, mail, links | all |
| file_picker (v12+: static `FilePicker.pickFiles`, `readAsBytes`) | uploads | all |
| image_picker / camera | photos | SAL, GAW |
| crypto | PBKDF2, hashes | SAL, GAW |
| web | `dart:js_interop` helpers | SAL, GAW |
| firebase_core, firebase_messaging | push | SAL, GAW |
| google_mlkit_face_detection, tflite_flutter **^0.12.1**, image | face login | GAW |
| fl_chart | charts | GAW, cs-gawda |
| pdf, printing | client PDFs | GAW |
| flutter_native_splash | splash | GAW |
| share_plus, path_provider | sharing/saving | GAW |
| flutter_map + OpenStreetMap / geolocator | maps (if needed) | ARDI |
| drift | full offline DB (only if field-offline is needed) | MED |

## 5. Android / build notes
- `android/gradle.properties`: `kotlin.jvm.target.validation.mode=warning`.
- `tflite_flutter ^0.12.1` (0.11 breaks APK build with the `org.tensorflow.lite` namespace error).
- Keep `key.properties`, `*.jks`, `google-services.json`, `GoogleService-Info.plist`, `env/prod.json` out of git.
- Regenerate Android splash drawables when the logo changes.
