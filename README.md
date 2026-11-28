# Smart Portage: backend (Node.js)

NestJS + PostgreSQL API for **Smart Portage**: follow-up of children with Down syndrome through the Portage method, from the center to home.
The Flutter app lives in [`samaahmed19/Portage_Flutter1`](https://github.com/samaahmed19/Portage_Flutter1).

- Working rules: [`CLAUDE.md`](CLAUDE.md) · Knowledge base: [`docs/reference/00-INDEX.md`](docs/reference/00-INDEX.md)
- API: [`docs/API.md`](docs/API.md) · [`docs/openapi.yaml`](docs/openapi.yaml) · Changes: [`docs/CHANGES-1.md`](docs/CHANGES-1.md)

## Run locally
Full step-by-step commands for Windows and Ubuntu: [docs/RUN-LOCAL.md](docs/RUN-LOCAL.md) (`node scripts/setup-local.mjs` creates `.env` and copies the activities file).

Needs Node 22+ and Docker (for Postgres).

```bash
npm install
npm run db:up                       # Postgres 16 in Docker (portage_dev + portage_test)
cp .env.example .env                # then fill the values (see below)
npm run build
node --env-file=.env dist/main.js   # migrates the DB, then listens on :5000
```

Minimum `.env` for development:
```
DATABASE_URL=postgres://portage:portage@127.0.0.1:5433/portage_dev
JWT_SECRET=<at least 32 random characters>
CLIENT_URL=http://localhost:8090
PLATFORM_OWNER_USERNAME=owner
PLATFORM_OWNER_PASSWORD=<your password>
SEED_DEMO=true
```
With `SEED_DEMO=true` (never in production) a demo center is created and its accounts are printed in the server console.

### Portage activities (licensed, not in git)
Put the activities file at `seed-private/portage_activities.csv` (the folder is git-ignored). On start, if the catalog is empty,
it is imported once. After that the platform owner manages the list in the app (Activities tab: import Excel/CSV/PDF, export, add, edit, delete).

### Guest mode
`GUEST_ENABLED=true` (default) creates a read-only "showcase" center with three sample children; "Explore as a guest" on the
sign-in screen opens it. Guests can look at everything there and change nothing.

## Tests
```bash
npm run test:unit                   # pure logic (usernames, phones, ids)
npm run test:e2e                    # API against portage_test (needs npm run db:up)
python3 scripts/openapi_gen.py      # regenerate docs/openapi.yaml after changing routes
```

Branches: one per phase, same name in both repos (`phase-<N>-<name>`).
