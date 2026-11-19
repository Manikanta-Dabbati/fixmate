#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
\getenv app_password FIXMATE_DB_PASSWORD
CREATE ROLE fixmate_app LOGIN PASSWORD :'app_password';
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE fixmate TO fixmate_app;
GRANT USAGE, CREATE ON SCHEMA public TO fixmate_app;
SQL
