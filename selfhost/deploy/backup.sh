#!/usr/bin/env bash
# Daily backup of LAsolution: database dump + uploads. Keeps 14 days. Run by /etc/cron.d/lasolution-backup.
set -euo pipefail
DIR=/srv/sites/lasolution/shared/backups
TS=$(date +%Y%m%d-%H%M)
mkdir -p "$DIR"
sudo -u postgres pg_dump -p 5432 -Fc lasolution > "$DIR/db-$TS.dump"
tar -C /srv/sites/lasolution/shared -czf "$DIR/uploads-$TS.tar.gz" --exclude=uploads/incoming uploads
find "$DIR" -type f \( -name 'db-*.dump' -o -name 'uploads-*.tar.gz' \) -mtime +14 -delete
chown -R site-lasolution:site-lasolution "$DIR"
chmod 640 "$DIR"/*
echo "backup ok: $TS"
