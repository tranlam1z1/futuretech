#!/usr/bin/env bash
# Backup of the compose database. Usage: bash infra/scripts/backup.sh [file]
# BACKUP_PASSPHRASE encrypts the dump (AES-256). BACKUP_KEEP_DAYS removes older dumps in backups/.
# shortcut: the copy stays on this machine; production still needs an off-site copy (D06).
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077
out="${1:-backups/futuretech-$(date -u +%Y%m%dT%H%M%SZ).dump}"
dump() { docker compose exec -T postgres sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"'; }
mkdir -p "$(dirname "$out")"
# A failed run must not leave a half-written file that looks like a backup.
trap 'rm -f "$out.part"' EXIT
if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  export BACKUP_PASSPHRASE
  [[ $out == *.enc ]] || out="$out.enc"
  dump | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_PASSPHRASE -out "$out.part"
else
  dump > "$out.part"
fi
mv "$out.part" "$out"
if [ -n "${BACKUP_KEEP_DAYS:-}" ]; then
  find backups -maxdepth 1 -name 'futuretech-*.dump*' -mtime +"$BACKUP_KEEP_DAYS" -delete
fi
echo "$out"
