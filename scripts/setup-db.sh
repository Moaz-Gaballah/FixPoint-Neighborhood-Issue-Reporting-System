#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# setup-db.sh — One-time database bootstrap script
#
# Run this ONCE before starting the backend for the first time.
# It creates the PostGIS extension (requires superuser) and grants the
# application user the needed schema privileges.
#
# Usage:
#   chmod +x scripts/setup-db.sh
#   ./scripts/setup-db.sh
#
# Or supply overrides:
#   DB_NAME=fixpoint_db DB_APP_USER=admin ./scripts/setup-db.sh
# ---------------------------------------------------------------------------

set -euo pipefail

DB_NAME="${DB_NAME:-fixpoint_db}"
DB_APP_USER="${DB_APP_USER:-admin}"

echo "▶ Installing PostGIS extension in '${DB_NAME}'..."
sudo -u postgres psql -d "${DB_NAME}" -c "
  CREATE EXTENSION IF NOT EXISTS postgis;
  GRANT USAGE ON SCHEMA public TO ${DB_APP_USER};
  GRANT CREATE ON SCHEMA public TO ${DB_APP_USER};
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${DB_APP_USER};
"

echo "✅ PostGIS installed and privileges granted."
echo "   You can now start the backend: cd backend && ./mvnw spring-boot:run"
