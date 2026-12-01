#!/usr/bin/env bash
# =============================================================================
#  LAsolution — install / update on the shared Ubuntu 22.04 server
#
#  Touches ONLY LAsolution's own resources:
#    user  site-lasolution            dirs  /srv/sites/lasolution, /var/www/lasolution-acme
#    env   /etc/sites/lasolution.env  db    role + database "lasolution" on PostgreSQL 14 (port 5432)
#    units site-lasolution(.service|-worker.service)   port 127.0.0.1:3301
#    nginx sites-available/lasolution.conf + snippets/lasolution-*.conf
#    cron  /etc/cron.d/lasolution-backup   logrotate /etc/logrotate.d/lasolution
#  Other sites (paramistech, pinum, zibatime, kharideamn) are never modified or restarted;
#  nginx is only *reloaded*, and only after `nginx -t` passes.
#
#  Usage (from the project folder on the server):
#    sudo ADMIN_PASSWORD='...' bash deploy/install.sh            # first install or update
#    sudo bash deploy/install.sh --rollback                      # back to previous release
# =============================================================================
set -Eeuo pipefail

APP=/srv/sites/lasolution
SHARED=$APP/shared
ENVF=/etc/sites/lasolution.env
PORT=3301
USER_=site-lasolution
DOMAINS=(lasolution.ir www.lasolution.ir adminpanel.lasolution.ir)
SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REL="$APP/releases/$(date +%Y%m%d-%H%M%S)"
LOG=/var/log/sites/lasolution.install.log

c_ok() { printf '\e[32m✔ %s\e[0m
' "$*"; }
c_info() { printf '\e[36m➜ %s\e[0m
' "$*"; }
c_warn() { printf '\e[33m⚠ %s\e[0m
' "$*"; }
die() { printf '\e[31m✘ %s\e[0m
' "$*"; exit 1; }
trap 'die "failed at line $LINENO — see $LOG"' ERR

[ "$(id -u)" = 0 ] || die "run with sudo"
mkdir -p /var/log/sites
exec > >(tee -a "$LOG") 2>&1
echo "===== $(date -Is) install from $SRC ====="

# ---------------------------------------------------------------- rollback ---
if [ "${1:-}" = "--rollback" ]; then
  CUR=$(readlink -f "$APP/current")
  PREV=$(ls -1d "$APP"/releases/*/ | sed 's#/$##' | grep -v "^$CUR$" | sort | tail -1)
  [ -n "$PREV" ] || die "no previous release"
  ln -sfn "$PREV" "$APP/current"
  systemctl restart site-lasolution site-lasolution-worker
  c_ok "rolled back to $PREV (database migrations are not reverted; a pre-deploy dump is in $SHARED/backups)"
  exit 0
fi

# ------------------------------------------------------------ preflight ---
c_info "preflight checks"
command -v node >/dev/null || die "node not found"
NODE_MAJ=$(node -p 'process.versions.node.split(".")[0]'); NODE_MIN=$(node -p 'process.versions.node.split(".")[1]')
{ [ "$NODE_MAJ" -gt 20 ] || { [ "$NODE_MAJ" -eq 20 ] && [ "$NODE_MIN" -ge 18 ]; }; } || die "Node >= 20.18 required (have $(node -v))"
command -v psql >/dev/null || die "psql not found"
systemctl is-active -q postgresql@14-main || die "postgresql@14-main is not running"
systemctl is-active -q nginx || die "nginx is not running"
if ss -ltnp | grep -q "127.0.0.1:$PORT " && ! systemctl is-active -q site-lasolution; then die "port $PORT is used by another program"; fi
FREE_GB=$(df -BG --output=avail / | tail -1 | tr -dc 0-9); [ "$FREE_GB" -ge 3 ] || die "less than 3GB free disk"
nginx -t >/dev/null 2>&1 || die "nginx config is already broken before we start — fix that first (nginx -t)"
c_ok "node $(node -v), postgres 14, nginx ok, ${FREE_GB}GB free"

# ------------------------------------------------------- system packages ---
c_info "system packages (ffmpeg for GIF→video, fonts; nothing existing is upgraded)"
NEED=()
command -v ffmpeg >/dev/null || NEED+=(ffmpeg)
dpkg -s fonts-vazirmatn >/dev/null 2>&1 || true
for p in libatk-bridge2.0-0 libgbm1 libxkbcommon0 libasound2 libxcomposite1 libxdamage1 libxrandr2 libpango-1.0-0 libcairo2 libcups2 libxss1 libnss3; do
  dpkg -s "$p" >/dev/null 2>&1 || NEED+=("$p")
done
if [ ${#NEED[@]} -gt 0 ]; then
  DEBIAN_FRONTEND=noninteractive apt-get install -y -q --no-install-recommends --no-upgrade "${NEED[@]}" || c_warn "some packages failed to install: ${NEED[*]}"
fi
c_ok "packages ready (ffmpeg: $(command -v ffmpeg >/dev/null && echo yes || echo no))"

# ------------------------------------------------------------ user/dirs ---
id "$USER_" >/dev/null 2>&1 || useradd --system --home-dir "$SHARED/home" --shell /usr/sbin/nologin "$USER_"
mkdir -p "$APP/releases" "$SHARED"/{uploads,backups,home,browser} /var/www/lasolution-acme /etc/sites
chown -R "$USER_:$USER_" "$SHARED"
chmod 755 "$APP" "$SHARED" "$SHARED/uploads"
touch /var/log/sites/lasolution.app.log /var/log/sites/lasolution.worker.log
chown "$USER_:$USER_" /var/log/sites/lasolution.*.log

# -------------------------------------------------------------- database ---
c_info "database"
PSQL=(sudo -u postgres psql -p 5432 -v ON_ERROR_STOP=1 -qtA)
if [ ! -f "$ENVF" ]; then
  : "${ADMIN_PASSWORD:?first install needs ADMIN_PASSWORD=... (the admin panel password)}"
  [ ${#ADMIN_PASSWORD} -ge 10 ] || die "ADMIN_PASSWORD must be at least 10 characters"
  DBPASS=$(openssl rand -hex 24)
  if [ "$("${PSQL[@]}" -c "SELECT 1 FROM pg_roles WHERE rolname='lasolution'")" = 1 ]; then
    "${PSQL[@]}" -c "ALTER ROLE lasolution WITH LOGIN PASSWORD '$DBPASS'"
  else
    "${PSQL[@]}" -c "CREATE ROLE lasolution WITH LOGIN PASSWORD '$DBPASS'"
  fi
  [ "$("${PSQL[@]}" -c "SELECT 1 FROM pg_database WHERE datname='lasolution'")" = 1 ] \
    || "${PSQL[@]}" -c "CREATE DATABASE lasolution OWNER lasolution ENCODING 'UTF8' TEMPLATE template0"
  "${PSQL[@]}" -c "REVOKE ALL ON DATABASE lasolution FROM PUBLIC"
  HASH=$(node "$SRC/scripts/hash-password.mjs" "$ADMIN_PASSWORD")
  umask 027
  cat > "$ENVF" <<ENV
NODE_ENV=production
HOST=127.0.0.1
PORT=$PORT
DATABASE_URL=postgres://lasolution:$DBPASS@127.0.0.1:5432/lasolution
SESSION_SECRET=$(openssl rand -hex 32)
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=$HASH
ADMIN_HOST=adminpanel.lasolution.ir
SITE_URL=https://lasolution.ir
UPLOAD_DIR=$SHARED/uploads
UPLOAD_URL=/uploads
WORKER_CONCURRENCY=2
ENV
  umask 022
  chown root:"$USER_" "$ENVF"; chmod 640 "$ENVF"
  c_ok "created database lasolution and $ENVF"
else
  c_ok "using existing $ENVF"
  "${PSQL[@]}" -d lasolution -c "SELECT 1" >/dev/null
  # pre-deploy safety dump
  sudo -u postgres pg_dump -p 5432 -Fc lasolution > "$SHARED/backups/pre-deploy-$(date +%Y%m%d-%H%M%S).dump"
  chown "$USER_:$USER_" "$SHARED"/backups/*.dump
  c_ok "pre-deploy database dump saved"
fi

# ----------------------------------------------------------------- build ---
c_info "building release $REL"
mkdir -p "$REL"
rsync -a --delete --exclude node_modules --exclude .output --exclude .env --exclude '.git' --exclude 'worker/node_modules' "$SRC/" "$REL/"
chown -R "$USER_:$USER_" "$REL"
BUILD_ENV=(env HOME="$SHARED/home" npm_config_cache="$SHARED/home/.npm" npm_config_update_notifier=false)
sudo -u "$USER_" "${BUILD_ENV[@]}" bash -c "cd '$REL' && npm ci --no-audit --no-fund --loglevel=error && NODE_ENV=production npx vite build"
sudo -u "$USER_" "${BUILD_ENV[@]}" bash -c "cd '$REL/worker' && npm ci --omit=dev --no-audit --no-fund --loglevel=error"
sudo -u "$USER_" "${BUILD_ENV[@]}" bash -c "cd '$REL' && npm prune --omit=dev --no-audit --no-fund --loglevel=error" || true
[ -f "$REL/.output/server/index.mjs" ] || die "build produced no server"
c_ok "build done"

# ---------------------------------------------- headless browser (optional) ---
if ! grep -q '^CHROMIUM_PATH=' "$ENVF"; then
  c_info "installing headless Chrome for JavaScript-heavy sites (optional)"
  if sudo -u "$USER_" "${BUILD_ENV[@]}" bash -c "cd '$SHARED/browser' && timeout 300 npx -y @puppeteer/browsers install chrome-headless-shell@stable --path '$SHARED/browser'" >/tmp/lasolution-browser.log 2>&1; then
    CH=$(find "$SHARED/browser" -type f -name chrome-headless-shell | head -1)
    if [ -n "$CH" ] && "$CH" --version >/dev/null 2>&1; then
      echo "CHROMIUM_PATH=$CH" >> "$ENVF"; c_ok "browser: $CH"
    else c_warn "browser downloaded but cannot start — JS rendering disabled"; fi
  else
    c_warn "could not download headless Chrome (often blocked from Iran). Scraper still works for normal sites; JS rendering disabled."
  fi
fi

# ------------------------------------------------------- migrate & seed ---
c_info "migrations"
sudo -u "$USER_" bash -c "set -a; . '$ENVF'; set +a; cd '$REL' && node scripts/migrate.mjs && node scripts/seed-catalog.mjs"

# ---------------------------------------------------------------- switch ---
PREV=$(readlink -f "$APP/current" 2>/dev/null || true)
ln -sfn "$REL" "$APP/current"
install -m 644 "$SRC/deploy/systemd/site-lasolution.service" /etc/systemd/system/site-lasolution.service
install -m 644 "$SRC/deploy/systemd/site-lasolution-worker.service" /etc/systemd/system/site-lasolution-worker.service
systemctl daemon-reload
systemctl enable -q site-lasolution site-lasolution-worker
systemctl restart site-lasolution site-lasolution-worker

c_info "health check"
OK=0
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" | grep -q '"ok":true'; then OK=1; break; fi
  sleep 1
done
if [ $OK != 1 ]; then
  c_warn "new release is unhealthy — last log lines:"; tail -30 /var/log/sites/lasolution.app.log || true
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    ln -sfn "$PREV" "$APP/current"; systemctl restart site-lasolution site-lasolution-worker
    die "rolled back to $PREV"
  fi
  die "app did not start"
fi
c_ok "app healthy on 127.0.0.1:$PORT"

# ----------------------------------------------------------------- nginx ---
c_info "nginx"
CDN_IPS=$(curl -fsS --max-time 15 https://www.arvancloud.ir/fa/ips.txt 2>/dev/null | grep -E '^[0-9a-f:.]+/[0-9]+$' || true)
[ -n "$CDN_IPS" ] || CDN_IPS=$(cat "$SRC/deploy/cdn-ips-default.txt")
{ echo "geo \$lasolution_from_cdn {"; echo "  default 0;"; echo "$CDN_IPS" | sed 's/^/  /; s/$/ 1;/'; echo "}"; } > /etc/nginx/snippets/lasolution-cdn-ips.conf
install -m 644 "$SRC/deploy/nginx/lasolution-proxy.conf" /etc/nginx/snippets/lasolution-proxy.conf
install -m 644 "$SRC/deploy/nginx/lasolution-ssl.conf" /etc/nginx/snippets/lasolution-ssl.conf

LE=/etc/letsencrypt/live/lasolution.ir
if [ -f "$LE/fullchain.pem" ]; then CERT=$LE/fullchain.pem; KEY=$LE/privkey.pem
else
  mkdir -p /etc/ssl/lasolution
  if [ ! -f /etc/ssl/lasolution/origin.crt ]; then
    openssl req -x509 -nodes -newkey rsa:2048 -days 825 -subj "/CN=lasolution.ir" \
      -addext "subjectAltName=DNS:lasolution.ir,DNS:www.lasolution.ir,DNS:adminpanel.lasolution.ir" \
      -keyout /etc/ssl/lasolution/origin.key -out /etc/ssl/lasolution/origin.crt 2>/dev/null
    chmod 600 /etc/ssl/lasolution/origin.key
  fi
  CERT=/etc/ssl/lasolution/origin.crt; KEY=/etc/ssl/lasolution/origin.key
fi
write_nginx() {
  local tmp; tmp=$(mktemp)
  sed "s#__CERT__#$1#g; s#__KEY__#$2#g" "$SRC/deploy/nginx/lasolution.conf" > "$tmp"
  [ -f /etc/nginx/sites-available/lasolution.conf ] && cp /etc/nginx/sites-available/lasolution.conf /etc/nginx/sites-available/lasolution.conf.bak
  install -m 644 "$tmp" /etc/nginx/sites-available/lasolution.conf; rm -f "$tmp"
  ln -sfn /etc/nginx/sites-available/lasolution.conf /etc/nginx/sites-enabled/lasolution.conf
  if ! nginx -t 2>/tmp/lasolution-nginx.err; then
    cat /tmp/lasolution-nginx.err
    if [ -f /etc/nginx/sites-available/lasolution.conf.bak ]; then mv /etc/nginx/sites-available/lasolution.conf.bak /etc/nginx/sites-available/lasolution.conf
    else rm -f /etc/nginx/sites-enabled/lasolution.conf; fi
    die "nginx -t failed; our config was reverted, other sites untouched"
  fi
  systemctl reload nginx
}
write_nginx "$CERT" "$KEY"
c_ok "nginx reloaded (cert: $CERT)"

# ----------------------------------------------------- Let's Encrypt (try) ---
if [ ! -f "$LE/fullchain.pem" ]; then
  c_info "requesting Let's Encrypt certificate (works when DNS points here via Arvan)"
  if certbot certonly --webroot -w /var/www/lasolution-acme --cert-name lasolution.ir \
      $(printf -- '-d %s ' "${DOMAINS[@]}") --non-interactive --agree-tos --register-unsafely-without-email \
      --deploy-hook "systemctl reload nginx" >/tmp/lasolution-certbot.log 2>&1; then
    write_nginx "$LE/fullchain.pem" "$LE/privkey.pem"; c_ok "Let's Encrypt certificate installed (auto-renews)"
  else
    c_warn "Let's Encrypt not issued yet (see /tmp/lasolution-certbot.log). The site runs with a self-signed origin certificate,"
    c_warn "which works behind ArvanCloud with SSL mode 'Full'. Re-run this script after DNS is set to get a real certificate."
  fi
fi

# ------------------------------------------------------- backups & logs ---
install -m 750 "$SRC/deploy/backup.sh" /usr/local/sbin/lasolution-backup
echo "30 3 * * * root /usr/local/sbin/lasolution-backup >> /var/log/sites/lasolution.backup.log 2>&1" > /etc/cron.d/lasolution-backup
install -m 644 "$SRC/deploy/logrotate-lasolution" /etc/logrotate.d/lasolution

# keep the 5 newest releases
ls -1dt "$APP"/releases/*/ | tail -n +6 | xargs -r rm -rf
find "$SHARED/backups" -name 'pre-deploy-*.dump' -mtime +30 -delete || true

# ------------------------------------------------------------------ done ---
echo
c_ok "LAsolution is live"
echo "   site:   https://lasolution.ir"
echo "   admin:  https://adminpanel.lasolution.ir   (user: admin)"
echo "   logs:   /var/log/sites/lasolution.{app,worker}.log"
echo "   status: systemctl status site-lasolution site-lasolution-worker"
echo "   check:  curl -s http://127.0.0.1:$PORT/api/health"
