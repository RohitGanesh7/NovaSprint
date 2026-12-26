#!/bin/sh
# Usage, from the project folder:  sh deploy/restore.sh 2026-01-31_020000
# Puts the database and uploaded files back as they were in that backup.
# Nothing is thrown away: the current database is kept under the name avarta_before_<time>.
set -eu
stamp=${1:?Give the date and time from the backup file names}
dc="docker compose -f docker-compose.prod.yml"

test -f "backups/db_$stamp.dump" || { echo "backups/db_$stamp.dump not found"; exit 1; }
test -f "backups/uploads_$stamp.tar.gz" || { echo "backups/uploads_$stamp.tar.gz not found"; exit 1; }
now=$(date +%Y%m%d%H%M%S)

# 1. Load the backup next to the live database, so a bad file changes nothing.
$dc exec -T backup createdb "restore_$now"
$dc exec -T backup pg_restore --no-owner --exit-on-error -d "restore_$now" "/backups/db_$stamp.dump"

# 2. Swap the two.
$dc stop backend
$dc exec -T backup psql -d postgres -v ON_ERROR_STOP=1 \
  -c "ALTER DATABASE avarta RENAME TO avarta_before_$now" \
  -c "ALTER DATABASE restore_$now RENAME TO avarta"

# 3. Put the files back. Files added since the backup are left where they are.
$dc run --rm --no-deps -T --user root -v "$PWD/backups:/backups:ro" --entrypoint sh backend \
  -c "tar -xzf /backups/uploads_$stamp.tar.gz -C /app/uploads && chown -R app /app/uploads"
$dc start backend
echo "Restored $stamp. The previous database is kept as avarta_before_$now."
