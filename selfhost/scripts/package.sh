#!/usr/bin/env bash
# Builds and produces lasolution-<date>.tar.gz to copy to the server.
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci --legacy-peer-deps --no-audit --no-fund || npm install --legacy-peer-deps --no-audit --no-fund
npm run build
NAME="lasolution-$(date +%Y%m%d-%H%M%S)"
tar czf "$NAME.tar.gz" .output db scripts deploy package.json .env.example README.md
echo "created $NAME.tar.gz"
