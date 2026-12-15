#!/usr/bin/env bash
# Baseline backup of the local compose database. Usage: bash infra/scripts/backup.sh [file]
# shortcut: local, unencrypted, manual. Production needs scheduled encrypted off-site copies (D06).
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:-backups/futuretech-$(date -u +%Y%m%dT%H%M%SZ).dump}"
mkdir -p "$(dirname "$out")"
docker compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$out"
echo "$out"
