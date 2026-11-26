#!/usr/bin/env bash
# First-time install AND upgrades. Touches only lasolution-owned resources:
#   user site-lasolution, /srv/sites/lasolution, /etc/lasolution, DB+role "lasolution" on the
#   existing PostgreSQL 14 cluster (port 5432), nginx site lasolution.conf, systemd lasolution.service, port 3301.
# Usage (on the server, from the extracted release dir):  sudo bash deploy/install.sh lasolution.ir
set -euo pipefail
DOMAIN="${1:?usage: sudo bash deploy/install.sh <domain>}"
APP=/srv/sites/lasolution
REL="$APP/releases/$(date +%Y%m%d-%H%M%S)"
SRC="$(cd "$(dirname "$0")/.." && pwd)"
ENVF=/etc/lasolution/lasolution.env

[ "$(id -u)" = 0 ] || { echo "run with sudo"; exit 1; }
ss -ltn | grep -q ':3301 ' && ! systemctl is-active -q lasolution && { echo "port 3301 is taken by another service; change PORT"; exit 1; }

id site-lasolution >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin site-lasolution
mkdir -p "$APP/releases" "$APP/logs" "$APP/backups" /etc/lasolution

# --- database (only creates our own role/db) ---
if [ ! -f "$ENVF" ]; then
  DBPASS="$(openssl rand -hex 24)"
  sudo -u postgres psql -p 5432 -v ON_ERROR_STOP=1 -tc "SELECT 1 FROM pg_roles WHERE rolname='lasolution'" | grep -q 1 \
    || sudo -u postgres psql -p 5432 -v ON_ERROR_STOP=1 -c "CREATE ROLE lasolution LOGIN PASSWORD '$DBPASS'"
  sudo -u postgres psql -p 5432 -v ON_ERROR_STOP=1 -c "ALTER ROLE lasolution PASSWORD '$DBPASS'"
  sudo -u postgres psql -p 5432 -tc "SELECT 1 FROM pg_database WHERE datname='lasolution'" | grep -q 1 \
    || sudo -u postgres psql -p 5432 -v ON_ERROR_STOP=1 -c "CREATE DATABASE lasolution OWNER lasolution ENCODING 'UTF8' TEMPLATE template0"
  sudo -u postgres psql -p 5432 -c "REVOKE ALL ON DATABASE lasolution FROM PUBLIC"
  read -rsp "Admin panel password (10+ chars): " ADMINPW; echo
  HASH="$(node "$SRC/scripts/hash-password.mjs" "$ADMINPW")"
  cat > "$ENVF" <<ENV
NODE_ENV=production
HOST=127.0.0.1
PORT=3301
DATABASE_URL=postgres://lasolution:$DBPASS@127.0.0.1:5432/lasolution
SESSION_SECRET=$(openssl rand -hex 32)
ADMIN_PASSWORD_HASH=$HASH
ENV
  chmod 640 "$ENVF"; chown root:site-lasolution "$ENVF"
fi

# --- release ---
mkdir -p "$REL"
cp -r "$SRC/.output" "$SRC/db" "$SRC/scripts" "$SRC/package.json" "$REL/"
cd "$REL"
# runtime needs only "pg" (everything else is bundled)
npm install --omit=dev --no-audit --no-fund --no-save pg@8 >/dev/null
chown -R site-lasolution:site-lasolution "$APP"
sudo -u site-lasolution bash -c "set -a; . $ENVF; set +a; node scripts/migrate.mjs"
ln -sfn "$REL" "$APP/current"

# --- systemd ---
cp "$SRC/deploy/lasolution.service" /etc/systemd/system/lasolution.service
systemctl daemon-reload
systemctl enable lasolution >/dev/null
systemctl restart lasolution

# --- nginx (own file only) ---
cp "$SRC/deploy/lasolution-proxy.conf" /etc/nginx/snippets/lasolution-proxy.conf
if [ ! -f /etc/nginx/sites-available/lasolution.conf ]; then
  sed "s/DOMAIN/$DOMAIN/g" "$SRC/deploy/nginx-lasolution.conf" > /etc/nginx/sites-available/lasolution.conf
  ln -sfn /etc/nginx/sites-available/lasolution.conf /etc/nginx/sites-enabled/lasolution.conf
fi
nginx -t && systemctl reload nginx

# --- daily DB backup ---
install -m 755 "$SRC/deploy/backup.sh" /usr/local/bin/lasolution-backup
echo "30 3 * * * root /usr/local/bin/lasolution-backup" > /etc/cron.d/lasolution-backup

# keep last 5 releases
ls -1dt "$APP"/releases/* | tail -n +6 | xargs -r rm -rf

sleep 2
curl -fsS http://127.0.0.1:3301/api/health && echo " <- app healthy"
echo "Done. Next (first install only): point DNS of $DOMAIN to this server, then:"
echo "  sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN"
