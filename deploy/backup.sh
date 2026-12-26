#!/bin/sh
# Saves the database and uploaded files once a day and keeps BACKUP_KEEP_DAYS days.
set -eu
umask 077

run_once() {
  stamp=$(date +%Y-%m-%d_%H%M%S)
  pg_dump --format=custom --file="/backups/db_$stamp.dump.part"
  mv "/backups/db_$stamp.dump.part" "/backups/db_$stamp.dump"
  tar -czf "/backups/uploads_$stamp.tar.gz" -C /uploads .
  find /backups -type f -mtime +"${BACKUP_KEEP_DAYS:-14}" -delete
  echo "Backup $stamp done"
}

if [ "${1:-}" = "once" ]; then run_once; exit; fi
while true; do
  run_once || echo "BACKUP FAILED" >&2
  sleep 86400
done
