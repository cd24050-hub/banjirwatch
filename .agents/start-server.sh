#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MARIADB_DIR="$HOME/.local/share/banjirwatch-mariadb"
MARIADB_DATA="$MARIADB_DIR/data"
MARIADB_RUN="$MARIADB_DIR/run"
MARIADB_SOCK="$MARIADB_RUN/mysqld.sock"
PORT="${PORT:-8000}"

# Ensure MariaDB is running before starting the PHP server
if [ -d "$MARIADB_DATA/mysql" ] && ! mysqladmin --socket="$MARIADB_SOCK" -u root ping >/dev/null 2>&1; then
  nohup mariadbd --no-defaults \
    --basedir=/usr \
    --datadir="$MARIADB_DATA" \
    --socket="$MARIADB_SOCK" \
    --pid-file="$MARIADB_RUN/mysqld.pid" \
    --bind-address=127.0.0.1 \
    --port=3306 \
    --log-error="$MARIADB_RUN/mariadb.err" \
    >/dev/null 2>&1 &

  for _ in $(seq 1 40); do
    if mysqladmin --socket="$MARIADB_SOCK" -u root ping >/dev/null 2>&1; then
      break
    fi
    sleep 0.25
  done
fi

exec php -S "127.0.0.1:${PORT}" -t "$REPO_ROOT"
