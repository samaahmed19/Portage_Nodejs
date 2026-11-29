#!/usr/bin/env bash
# Puts Smart Portage (API + Postgres + Flutter web) on a server that already runs Ordira.
# Usage (on the server, from Portage_Nodejs/deploy/oracle):  ./setup.sh portage.example.com
# Safe to run again: secrets are made once, the Caddy block is added once, containers are rebuilt.
set -euo pipefail

DOMAIN="${1:?usage: ./setup.sh <portage domain, e.g. portage.example.com>}"
cd "$(dirname "$0")"

# 1. Ordira's Caddy (owns ports 80/443): its container, its Docker network and its Caddyfile on disk.
CADDY="$(docker ps --format '{{.Names}}' | grep -E '^ordira-caddy' | head -n1 || true)"
[ -n "$CADDY" ] || { echo "Ordira's Caddy container is not running. Start Ordira first."; exit 1; }
NET="$(docker inspect "$CADDY" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}' | awk '{print $1}')"
CADDYFILE="$(docker inspect "$CADDY" --format '{{range .Mounts}}{{if eq .Destination "/etc/caddy/Caddyfile"}}{{.Source}}{{end}}{{end}}')"
[ -n "$NET" ] && [ -f "$CADDYFILE" ] || { echo "Could not find Ordira's network or Caddyfile."; exit 1; }
echo "Ordira Caddy: $CADDY · network: $NET · Caddyfile: $CADDYFILE"

# 2. Server env with random secrets, written once and readable only by this user.
if [ ! -f .env ]; then
  rnd() { openssl rand -base64 64 | tr -d '/+=\n' | cut -c1-"$1"; }
  OWNER_PASS="$(rnd 20)"
  umask 077
  cat > .env <<EOT
POSTGRES_PASSWORD=$(rnd 32)
JWT_SECRET=$(rnd 64)
PLATFORM_OWNER_USERNAME=owner
PLATFORM_OWNER_PASSWORD=$OWNER_PASS
CLIENT_URL=https://$DOMAIN,https://portagereleaseone.vercel.app
GUEST_ENABLED=true
ORDIRA_NETWORK=$NET
EOT
  echo
  echo "Platform owner (shown once, also kept in deploy/oracle/.env on this server):"
  echo "  username: owner"
  echo "  password: $OWNER_PASS"
  echo "Do not paste it in a chat. Change it after the first sign-in."
  echo
fi

# 3. The Flutter web build and the licensed activities file (both copied from a laptop, never in git).
mkdir -p web seed-private
[ -f web/index.html ] || echo "WARNING: web/index.html is missing: copy the Flutter build/web here (see docs/DEPLOY-ORACLE.md)."
[ -f seed-private/portage_activities.csv ] || echo "NOTE: seed-private/portage_activities.csv is missing: the catalog stays empty until it is imported from the app."

# 4. Build and start Portage (no ports published; Ordira is not touched).
docker compose up -d --build

# 5. Add Portage's site to Ordira's Caddy once: check it first on a copy, then append and reload.
if grep -q "Smart Portage" "$CADDYFILE"; then
  echo "Caddy already has the Portage block."
else
  TMP="$(mktemp)"
  { cat "$CADDYFILE"; echo; sed "s/PORTAGE_DOMAIN/$DOMAIN/" portage-site.caddy; } > "$TMP"
  docker cp "$TMP" "$CADDY":/tmp/Caddyfile.check
  docker exec "$CADDY" caddy validate --config /tmp/Caddyfile.check --adapter caddyfile
  # Append in place (keeps the file the container has mounted) and reload; Ordira keeps running.
  { echo; sed "s/PORTAGE_DOMAIN/$DOMAIN/" portage-site.caddy; } >> "$CADDYFILE"
  rm -f "$TMP"
fi
docker exec "$CADDY" caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile

echo
echo "Done. Open https://$DOMAIN (the certificate can take a minute the first time)."
echo "API health: https://$DOMAIN/api/health"
