#!/usr/bin/env bash
# Restores a dump into a throwaway database and compares row counts with the live one.
# Never writes to the live database. Usage: bash infra/scripts/restore-check.sh <file>
set -euo pipefail
cd "$(dirname "$0")/../.."
file="${1:?usage: restore-check.sh <dump file>}"
scratch="restore_check_$$"
run() { docker compose exec -T postgres sh -c "$1"; }

run "createdb -U \"\$POSTGRES_USER\" $scratch"
trap 'run "dropdb -U \"\$POSTGRES_USER\" --if-exists $scratch"' EXIT
plain() {
  if [[ $file == *.enc ]]; then
    export BACKUP_PASSPHRASE="${BACKUP_PASSPHRASE:?encrypted dump: set BACKUP_PASSPHRASE}"
    openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in "$file"
  else
    cat "$file"
  fi
}
plain | run "pg_restore --exit-on-error -U \"\$POSTGRES_USER\" -d $scratch"

tables="branches users role_grants sessions recovery_codes students guardians guardian_links student_codes programs courses course_teachers chapters lessons lesson_versions lesson_items resources session_lessons learning_logs allowed_hosts leads lead_events lead_trials lead_tasks site_pages site_settings questions assignments submissions certificates notifications announcements learning_reports external_ids import_jobs fee_plans discounts contracts receivables payments rooms classes class_assistants class_sessions enrollments attendance attendance_changes audit_events system_settings"
status=0
for table in $tables; do
  query="psql -tA -U \"\$POSTGRES_USER\" -c 'SELECT count(*) FROM $table'"
  live=$(run "$query -d \"\$POSTGRES_DB\"")
  restored=$(run "$query -d $scratch")
  echo "$table live=$live restored=$restored"
  [ "$live" = "$restored" ] || status=1
done
[ $status = 0 ] && echo "restore check passed" || echo "restore check FAILED"
exit $status
