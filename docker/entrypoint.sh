#!/bin/sh
set -eu

SERVICE="${HH_SERVICE:-web}"
APP_USER="${APP_USER:-happyhouse}"

mkdir -p /app/data /app/backups

if [ "$(id -u)" = "0" ]; then
  chown -R "${APP_USER}:${APP_USER}" /app/data /app/backups 2>/dev/null || true
else
  if [ ! -w /app/data ] || [ ! -w /app/backups ]; then
    echo "ERROR: /app/data or /app/backups is not writable by uid $(id -u)." >&2
    echo "On the host run: sudo chown -R 1001:1001 ./data ./backups" >&2
    exit 1
  fi
fi

run_cmd() {
  if [ "$(id -u)" = "0" ]; then
    exec runuser -u "${APP_USER}" -- "$@"
  fi
  exec "$@"
}

case "$SERVICE" in
  web)
    run_cmd node server.js
    ;;
  worker)
    run_cmd ./node_modules/.bin/tsx scripts/climate-worker.ts
    ;;
  bot)
    run_cmd ./node_modules/.bin/tsx bot/index.ts
    ;;
  migrate)
    run_cmd ./node_modules/.bin/tsx scripts/db-migrate.ts
    ;;
  migrate-passwords)
    run_cmd ./node_modules/.bin/tsx scripts/migrate-passwords.ts
    ;;
  backup)
    run_cmd ./node_modules/.bin/tsx scripts/backup-db.ts
    ;;
  backup-daemon)
    run_cmd ./node_modules/.bin/tsx scripts/backup-daemon.ts
    ;;
  *)
    echo "Unknown HH_SERVICE=$SERVICE (expected web|worker|bot|migrate|migrate-passwords|backup|backup-daemon)" >&2
    exit 1
    ;;
esac
