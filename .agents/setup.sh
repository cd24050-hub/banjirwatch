#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MARIADB_DIR="$HOME/.local/share/banjirwatch-mariadb"
MARIADB_DATA="$MARIADB_DIR/data"
MARIADB_RUN="$MARIADB_DIR/run"
MARIADB_SOCK="$MARIADB_RUN/mysqld.sock"

# Ensure non-interactive bash shells execute ~/.bashrc exports cleanly
sed -i '/case \$- in/,/esac/d' "$HOME/.bashrc" 2>/dev/null || true

# Install missing OS dependencies non-interactively
APT_PKGS=()
if ! command -v mariadbd >/dev/null 2>&1; then
  APT_PKGS+=(mariadb-server)
fi
if [ ! -f /usr/share/java/servlet-api.jar ]; then
  APT_PKGS+=(libservlet-api-java)
fi
if ! command -v php >/dev/null 2>&1; then
  APT_PKGS+=(php-cli php-mysql php-curl php-mbstring php-xml)
elif ! php -m 2>/dev/null | grep -qi '^pdo_mysql$'; then
  APT_PKGS+=(php-mysql)
fi

if [ "${#APT_PKGS[@]}" -gt 0 ]; then
  sudo DEBIAN_FRONTEND=noninteractive apt-get update -qq
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "${APT_PKGS[@]}"
fi

# Initialize userspace MariaDB data directory (idempotent)
mkdir -p "$MARIADB_DATA" "$MARIADB_RUN"
if [ ! -d "$MARIADB_DATA/mysql" ]; then
  mariadb-install-db --no-defaults \
    --basedir=/usr \
    --datadir="$MARIADB_DATA" \
    --auth-root-authentication-method=normal >/dev/null
fi

# Start MariaDB on 127.0.0.1:3306 if not already running
if ! mysqladmin --socket="$MARIADB_SOCK" -u root ping >/dev/null 2>&1; then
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

mysqladmin --socket="$MARIADB_SOCK" -u root ping >/dev/null

# Ensure root@127.0.0.1 matches default includes/db.php credentials
mariadb --socket="$MARIADB_SOCK" -u root -e \
  "CREATE USER IF NOT EXISTS 'root'@'127.0.0.1' IDENTIFIED BY ''; GRANT ALL PRIVILEGES ON *.* TO 'root'@'127.0.0.1' WITH GRANT OPTION; FLUSH PRIVILEGES;"

# Seed banjirwatch schema only if flood_reports table does not yet exist
if ! mariadb --socket="$MARIADB_SOCK" -u root -e "SELECT 1 FROM banjirwatch.flood_reports LIMIT 1;" >/dev/null 2>&1; then
  mariadb --socket="$MARIADB_SOCK" -u root < "$REPO_ROOT/database/banjirwatch.sql"
fi

# Verify PHP PDO connectivity to banjirwatch database
php -r 'require $argv[1]; $pdo = get_db(); $c = (int)$pdo->query("SELECT COUNT(*) FROM flood_reports")->fetchColumn(); echo "BanjirWatch DB ready (flood_reports={$c})\n";' "$REPO_ROOT/includes/db.php"
