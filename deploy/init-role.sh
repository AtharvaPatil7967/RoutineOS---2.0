#!/bin/sh
set -eu
# Sourced on first initialization. Random hex is read inside psql, never echoed.
psql -v ON_ERROR_STOP=1 --username postgres --dbname postgres <<'SQL'
\set pass `cat /run/secrets/db_pass`
CREATE ROLE routineos_local LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD :'pass';
GRANT USAGE,CREATE ON SCHEMA public TO routineos_local;
SQL
