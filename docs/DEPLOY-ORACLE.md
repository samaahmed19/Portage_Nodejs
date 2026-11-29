# Deploy Smart Portage on the team's Oracle server (next to Ordira)

The Oracle server (Ubuntu, ARM64, 2 cores, 11 GB RAM, 37 GB free) already runs Ordira with Docker.
Ordira's Caddy owns ports 80 and 443. Portage is added beside it without changing Ordira's containers:

```
https://PORTAGE_DOMAIN ──> ordira-caddy (80/443, HTTPS)
                              ├── /api/*  ──> portage-api:5000  ──> portage-db (private network)
                              └── /       ──> portage-web:80    (Flutter web files)
```

- `portage-api`, `portage-web` and `portage-db` publish no ports. Ordira's Caddy reaches the first two over Ordira's Docker network.
- The only change on the Ordira side: `setup.sh` appends one site block to Ordira's `Caddyfile`, after validating a copy, then reloads Caddy. Ordira keeps running throughout. Remove the block between the "Smart Portage" lines to take Portage off.
- Ordira's `Caddyfile` is changed locally on the server. A later `git pull` of Ordira that touches the same file needs the block re-added (run `setup.sh` again).
- The web app is built without `API_BASE_URL`, so it calls `/api` on its own domain: no CORS, one link.

## What you need first
1. **A domain name for Portage** whose DNS `A` record points at the server's public IP, e.g. `portage.<your-domain>`. No domain: a free subdomain from a dynamic-DNS service also works. Caddy cannot issue the HTTPS certificate until the DNS points at the server.
2. The SSH key (`ssh-key-2026-11-27.key`) in Downloads. Never share it or commit it.
3. Optional: the licensed `portage_activities.csv` (not in git). Without it the catalog starts empty and can be imported from the app.

## 1. On the laptop: build the Flutter web app

Ubuntu (bash):
```bash
cd ~/Downloads/Portage_Flutter1
git fetch origin && git checkout phase-7-team-sounds-joy && git pull
flutter pub get
flutter gen-l10n
flutter build web --release
```

Windows (cmd):
```bat
cd /d %USERPROFILE%\Downloads\Portage_Flutter1
git fetch origin
git checkout phase-7-team-sounds-joy
git pull
call flutter pub get
call flutter gen-l10n
call flutter build web --release
```

Do **not** pass `--dart-define-from-file=env/dev.json` here: that points the app at `localhost`.

## 2. On the server: get the backend

```bash
cd ~
[ -d Portage_Nodejs ] || git clone https://github.com/samaahmed19/Portage_Nodejs.git
cd Portage_Nodejs
git fetch origin && git checkout phase-7-team-sounds-joy && git pull
```

If the repository is private, `git clone` asks for a username and a password: use a GitHub personal access token with read access as the password, typed on the server only.

## 3. From the laptop: copy the web build (and the activities file)

Replace `SERVER_IP` with the server's public IP.

Ubuntu (bash):
```bash
cd ~/Downloads
ssh -i ssh-key-2026-11-27.key ubuntu@SERVER_IP "rm -rf ~/Portage_Nodejs/deploy/oracle/web && mkdir -p ~/Portage_Nodejs/deploy/oracle/seed-private"
scp -i ssh-key-2026-11-27.key -r Portage_Flutter1/build/web ubuntu@SERVER_IP:~/Portage_Nodejs/deploy/oracle/web
scp -i ssh-key-2026-11-27.key portage_activities.csv ubuntu@SERVER_IP:~/Portage_Nodejs/deploy/oracle/seed-private/
```

Windows (cmd):
```bat
cd /d %USERPROFILE%\Downloads
ssh -i ssh-key-2026-11-27.key ubuntu@SERVER_IP "rm -rf ~/Portage_Nodejs/deploy/oracle/web && mkdir -p ~/Portage_Nodejs/deploy/oracle/seed-private"
scp -i ssh-key-2026-11-27.key -r Portage_Flutter1\build\web ubuntu@SERVER_IP:~/Portage_Nodejs/deploy/oracle/web
scp -i ssh-key-2026-11-27.key portage_activities.csv ubuntu@SERVER_IP:~/Portage_Nodejs/deploy/oracle/seed-private/
```

## 4. On the server: start Portage

```bash
cd ~/Portage_Nodejs/deploy/oracle
./setup.sh portage.your-domain.com
```

The first run prints the platform owner's password once (it is also kept in `deploy/oracle/.env`, readable only by the `ubuntu` user). Then open `https://portage.your-domain.com`.

## Updating later
- Backend: `cd ~/Portage_Nodejs && git pull && cd deploy/oracle && docker compose up -d --build`
- Web: repeat steps 1 and 3, then `cd ~/Portage_Nodejs/deploy/oracle && docker compose restart portage-web`

## Checks and logs
```bash
cd ~/Portage_Nodejs/deploy/oracle
docker compose ps
docker compose logs -f portage-api
curl -s https://portage.your-domain.com/api/health
```

## Backups
```bash
mkdir -p ~/backups/portage
cd ~/Portage_Nodejs/deploy/oracle
docker compose exec -T portage-db pg_dump -U portage portage | gzip > ~/backups/portage/portage_$(date +%F_%H%M).sql.gz
```
Copy the backups off the server from time to time. Photos live in the `portage_portage_uploads` Docker volume.

## Removing Portage
```bash
cd ~/Portage_Nodejs/deploy/oracle
docker compose down          # add -v to delete the database and photos as well
```
Then delete the "Smart Portage" block from Ordira's `Caddyfile` and run
`docker exec ordira-caddy-1 caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile`.

## Security note
- The `.env` file on the server holds the database password, the JWT secret and the owner password. It is created with owner-only permissions and is ignored by git. Never paste it into a chat.
- The database has no public port; only `portage-api` can reach it.
- Everything goes over HTTPS through Caddy (certificates are renewed by Caddy itself).
- Guest mode (`GUEST_ENABLED=true`) shows the read-only sample center to anyone. Set it to `false` in `.env` and run `docker compose up -d` if that is not wanted.
