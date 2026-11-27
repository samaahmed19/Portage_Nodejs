# 05. Deployment and hosting

Earlier projects ran .NET on **MonsterASP (IIS)** and Flutter web on **Vercel** (or inside `wwwroot`). Portage's backend is Node.js, so we choose the host again. Final choice is in `08-OPEN-DECISIONS.md`.

## 1. Options for the Node.js API

| Option | Pros | Cons | Fit |
|---|---|---|---|
| **A. Render / Railway / Koyeb (container PaaS)** + **Neon or Supabase Postgres** | Git push deploys, HTTPS, env vars UI, real Node process (workers + SSE work), logs | Free tiers sleep when idle (first request slow, workers pause); Railway is usage-billed | **Recommended for the graduation demo**: deploy from the repo, upgrade to an always-on plan before the defence |
| **B. VPS + Docker Compose** (Ordira `npm run prod` pattern: postgres + migrate + api + web + Caddy HTTPS + daily `pg_dump`) | Full control, always on, cheapest long-term, same as Ordira prod | You manage the server, updates, backups | Best for real launch |
| **C. MonsterASP Node.js (IIS + iisnode)** | Team already has accounts and scripts; free | IIS stops idle apps (workers/SSE stop); no `npm install` on server, so you upload a **bundled** app (esbuild single file + needed `node_modules`) + `web.config`; NestJS deployments there have hit `502.5 Process Failure`; no PostgreSQL on the host (needs Neon/Supabase over SSL; check outbound 5432 is allowed) | Only if A/B are impossible |

## 2. Database
- **PostgreSQL** hosted on Neon or Supabase (`sslmode=require`), or the Postgres container on the VPS.
- Separate databases: `portage_dev` (local Docker), `portage_test` (name **must** end with `_test`; tests refuse otherwise), production.
- Local run guard: dev scripts refuse to run against a non-local host or `NODE_ENV=production` (Ordira `db:reset` rule; SalesERP `~/.project.env` guard).
- Backups: daily `pg_dump`, keep 14 days, copy off the server.

## 3. Flutter web
- **Vercel** (static): `flutter build web --release --dart-define=API_BASE_URL=...`, deploy `build/web` (Framework: Other, no build command).
- `flutter build web` **deletes** `build/web/.vercel`: keep the link in `~/.portage_vercel_link` and restore it after every build:
  `rm -rf build/web/.vercel && cp -r ~/.portage_vercel_link build/web/.vercel`
- `vercel.json`: SPA rewrite to `index.html`; `no-cache` for `index.html`, `flutter_service_worker.js`, `main.dart.js`; rewrites for `.tflite`/`.wasm` if used.
- After each deploy: hard refresh (the service worker keeps the old build).
- Add the Vercel URL to the API's `CLIENT_URL` (CORS). Cross-site cookies won't be sent, so the web app uses **Bearer** tokens.
- Alternative: serve `build/web` from the API (`ServeStaticModule`) on the same domain, keeping `uploads/` untouched (Ardi `build_web_for_hosting.sh`).

## 4. Mobile and desktop
- Android: `tool/build_apk.sh <API_URL>` → `flutter build apk --release --dart-define=API_BASE_URL=...`.
- Windows: GitHub Actions `build-desktop.yml` with `workflow_dispatch` (only shows after it's merged into the default branch).

## 5. Deploy script rules (port of CS Gawda / Ordira `deploy_monster.sh`)
1. Never upload `.env`, `uploads/`, source maps of secrets or `*.pdb`-like debug files; upload `.env` separately only when asked, checked **without printing values**.
2. Put the app offline (`app_offline.htm` on IIS) during upload; backup the server copy first (`BACKUP=1`), keep only the latest backup.
3. Upload `web.config` only on `FIRST_TIME=1`; **before diagnosing a 404, open the server's `web.config` and check what it starts** (CS Gawda lost days: the upload went to another site whose config ran a different app).
4. After upload: `GET /api/health` must be 200 with `db: ok`, and a **new protected route without a token must return 401** (404 = the old version is still running).
5. Print a reminder at the end: `TEST_ACCOUNTS_ENABLED=false`, change default passwords, check CORS, confirm `uploads/` still exists.
6. Never suggest "delete everything and re-upload" before checking `web.config` and where `uploads/` lives.

## 6. Production checklist
- [ ] `NODE_ENV=production`, strong `JWT_SECRET` (≥ 32), `SECRET_BOX_KEY`, `DATABASE_URL` with SSL
- [ ] `CLIENT_URL` = real web origins only
- [ ] Swagger UI and `/docs` disabled in production
- [ ] Test accounts disabled, demo seed disabled, default passwords changed
- [ ] Health check green, 401 check passes, uploads folder present
- [ ] Backups scheduled and restorable
- [ ] Any password ever pasted in a chat has been rotated
