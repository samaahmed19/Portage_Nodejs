# 06. Lessons learned (apply from day one)

Collected from the CHANGES files and the five prompts. Each one cost the team time before.

## Backend
1. **Migrator must wait for Postgres** and retry; booting before the DB container is healthy crashed with `EndOfStream` (Ordira).
2. **Enforce plan limits on day one**; CS Gawda stored them without enforcing, which became tech debt.
3. **Every new entity must be tenant-scoped**, or it is silently shared across tenants. Add a test that walks all tables.
4. Cross-tenant answers are **404**, not 403 (don't leak existence).
5. Never trust role/tenant from the token; reload from DB.
6. Optional integrations (SMTP, FCM, SMS, Meta, payments, AI) **must not crash** the server when unconfigured; the UI says "not configured".
7. Webhooks get redelivered: handlers must be idempotent, and two quick messages from the same sender must not create two conversations (advisory lock per sender).
8. Notifications via DB triggers + `set_config('app.actor')` so users aren't notified of their own action; `app.silent` for bulk jobs (Ordira).
9. Dashboards from rollups kept by triggers, not raw scans; never delete from rollup tables directly.
10. SQL Server's `SUM` over a subquery (Msg 130) doesn't apply to Postgres, but the rule holds: aggregate from the base table.
11. A login check in deploy scripts must look for real error messages, not the word "authentication" (a DLL name contains it). Never print passwords.
12. IIS/free tiers stop idle apps, so background workers stop too. Plan scheduled work on an always-on host.

## Flutter
13. Long forms in a lazy `ListView` skip validation of off-screen fields: use `FormStepper` + `IndexedStack`.
14. SnackBars cover stepper buttons: show errors in a bar **above** the buttons.
15. `TextDirection` clashes with intl: `hide TextDirection`.
16. Build for 360 / 768 / 1280 / 1920; long names get `…` + tooltip; sidebar scrolls.
17. `const` with theme-dependent colours breaks dark mode/tenant colours: use getters.
18. Duplicate ARB keys and missing translations: run the l10n check script before every delivery.
19. ARB key names must not clash with `AppLocalizations` members (`code`).
20. Use `initialValue` + `key` instead of deprecated `value`; `withValues()` instead of `withOpacity()`.
21. `file_picker` v12+: static `FilePicker.pickFiles` and `readAsBytes`.
22. `tflite_flutter ^0.12.1`, not 0.11 (APK namespace error); `kotlin.jvm.target.validation.mode=warning`.
23. Keyboard-language switch on desktop loses text focus: `FocusKeeper`.
24. Password field typing broke on language change: the field owns its `FocusNode` and is bound to locale/direction.
25. Profile photo cached only at login stays stale: refresh the cache after every `GET /me` and bump the photo version notifier.
26. Dark mode contrast: icons/text lighter than the dark primary (SalesERP 25).
27. `flutter clean` / `flutter build web` wipe `build/web` (and the `.vercel` link): restore the link after building.
28. Web service worker serves the old build: hard refresh after deploy, `no-cache` headers.
29. Prefer `replace` navigation; no back arrow on pickers replaced by the next page; F5 must keep the route.
30. Ambiguous class names across imports (like C#'s CS0104) also happen in Dart: use `show`/`hide`/prefixes.

## Process
31. Be honest about verification: "written", "syntax-checked only", "tested", "postponed" are different statuses.
32. Every phase: its own branch, `CHANGES-N.md`, updated docs (API, guide, viva Q&A, book).
33. Commands for the team in **one block** at the end of the message.
34. Secrets pasted in chat must be rotated immediately.
35. Don't restyle or "improve" screens nobody asked about; "revert" means exactly back to the original.
36. Legal texts (contracts, terms) are templates until a lawyer reviews them; the UI must say so. Never claim the platform guarantees money or ownership.
