# Run Trisomy (Smart Portage) locally (current phase: `phase-8-roles-workflow`)

Everything lives in the **Downloads** folder:
`Downloads/Portage_Nodejs`, `Downloads/Portage_Flutter1` and the licensed activities file `Downloads/portage_activities.csv`.
Two terminals: one for the API (stays running), one for the app.

Local ports (chosen so they do not clash with the team's other projects, e.g. Ordira uses 5432 and 8080):
API **5000**, app **8090**, Postgres **5433** (container `portage-dev-db`).
Open http://localhost:8090 when the app is up. The platform owner's password is printed once by `setup-local.mjs` (first run only).

## Windows (cmd)

One time only, if a tool is missing (then close and reopen cmd):
```bat
winget install -e --id Git.Git
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Docker.DockerDesktop
```
Flutter: unzip the SDK to `C:\src\flutter` and add `C:\src\flutter\bin` to PATH (https://docs.flutter.dev/get-started/install/windows).

Terminal 1, the API:
```bat
cd /d %USERPROFILE%\Downloads
if not exist Portage_Nodejs git clone https://github.com/samaahmed19/Portage_Nodejs.git
cd Portage_Nodejs
git fetch origin
git checkout phase-8-roles-workflow
git pull
call npm install
node scripts\setup-local.mjs
start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
powershell -NoProfile -Command "while (-not (docker info 2>$null)) { Write-Host 'waiting for Docker...'; Start-Sleep 5 }"
call npm run db:up
call npm run build
call npm run test:unit
node --env-file=.env dist/main.js
```

Terminal 2, the app:
```bat
cd /d %USERPROFILE%\Downloads
if not exist Portage_Flutter1 git clone https://github.com/samaahmed19/Portage_Flutter1.git
cd Portage_Flutter1
git fetch origin
git checkout phase-8-roles-workflow
git pull
call flutter pub get
call flutter gen-l10n
call flutter analyze
call flutter run -d web-server --web-port 8090 --dart-define-from-file=env/dev.json
```

## Ubuntu (bash)

One time only:
```bash
sudo apt update && sudo apt install -y git curl docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo snap install node --classic --channel=22
sudo snap install flutter --classic
```

Terminal 1, the API:
```bash
cd ~/Downloads
[ -d Portage_Nodejs ] || git clone https://github.com/samaahmed19/Portage_Nodejs.git
cd Portage_Nodejs
git fetch origin && git checkout phase-8-roles-workflow && git pull
npm install
node scripts/setup-local.mjs
sudo docker compose -f docker-compose.dev.yml up -d
npm run build
npm run test:unit
node --env-file=.env dist/main.js
```

Terminal 2, the app:
```bash
cd ~/Downloads
[ -d Portage_Flutter1 ] || git clone https://github.com/samaahmed19/Portage_Flutter1.git
cd Portage_Flutter1
git fetch origin && git checkout phase-8-roles-workflow && git pull
flutter pub get
flutter gen-l10n
flutter analyze
flutter run -d web-server --web-port 8090 --dart-define-from-file=env/dev.json
```

## Web app on Vercel + API on this machine
The Vercel build (`flutter build web --release --dart-define-from-file=env/dev.json`) calls `http://localhost:5000/api`,
so it works from Chrome or Edge **on the machine that runs the API** (allow "local network access" if asked).
The API must allow the Vercel origin (CORS):
```
CLIENT_URL=http://localhost:8090,https://portagereleaseone.vercel.app
```
Phones and other devices need an HTTPS tunnel to the API and a new build with that address.

## Local accounts page
`node scripts/credentials-page.mjs` writes `seed-private/credentials.html` (git-ignored): the platform owner from this machine's `.env`,
the demo accounts (`SEED_DEMO=true`), the child default password, and the guest. Local only; never share or commit it.
Open it: Ubuntu `xdg-open seed-private/credentials.html` · Windows `start seed-private\credentials.html`.

## Optional: API e2e tests (with the database up, API stopped or running)
Windows: `cd /d %USERPROFILE%\Downloads\Portage_Nodejs && call npm run test:e2e`
Ubuntu: `cd ~/Downloads/Portage_Nodejs && npm run test:e2e`

## Stop
Ctrl+C in each terminal, then `npm run db:down` (Ubuntu: `sudo docker compose -f docker-compose.dev.yml down`). Data stays in the Docker volume.
