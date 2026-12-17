#!/bin/sh
# Applies database migrations (guarded by a Postgres advisory lock, so several
# replicas can start at once), then hands PID 1 to the Next.js server.
#
# When the database cannot be reached the server starts anyway: public pages work,
# everything else answers 503, and the migrations are tried again in the background.
# A migration that fails for any other reason still stops the container.
set -e

if [ "${SKIP_MIGRATIONS:-false}" != "true" ]; then
  MIGRATE="${MIGRATE_SCRIPT:-/app/migrate.cjs}"
  code=0
  node "$MIGRATE" || code=$?
  if [ "$code" -eq 75 ]; then
    echo "[start] starting without the database; migrations run as soon as it answers"
    node "$MIGRATE" --keep-trying &
  elif [ "$code" -ne 0 ]; then
    exit "$code"
  fi
fi

exec "$@"
