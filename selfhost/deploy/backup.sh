#!/usr/bin/env bash
# Daily dump of ONLY the lasolution database; keeps 14 days.
set -euo pipefail
DIR=/srv/sites/lasolution/backups
mkdir -p "$DIR"
sudo -u postgres pg_dump -Fc lasolution > "$DIR/lasolution-$(date +%F).dump"
find "$DIR" -name 'lasolution-*.dump' -mtime +14 -delete
