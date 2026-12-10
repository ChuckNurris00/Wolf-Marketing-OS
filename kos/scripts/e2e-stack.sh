#!/usr/bin/env bash
# Lokaler Supabase-Nachbau ohne Docker fuer den Browser-Test: Postgres + Supabase Auth (GoTrue) + PostgREST + Gateway.
# Voraussetzungen: laufendes Postgres auf 127.0.0.1:54322 (User postgres, trust), Binaries in $STACK (auth, postgrest).
# Ergebnis: http://127.0.0.1:54321 (/auth/v1, /rest/v1); Schluessel in $STACK/keys.env (ANON, SERVICE).
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
STACK="${STACK:-/tmp/stack}"; DB="${KOS_E2E_DB:-kos_e2e}"
export PGHOST=127.0.0.1 PGPORT=54322 PGUSER=postgres
JWT="${JWT_SECRET:-super-secret-jwt-token-with-at-least-32-characters-long}"
pkill -f "auth serve" 2>/dev/null || true; pkill -f "postgrest pgrst.conf" 2>/dev/null || true; pkill -f "node gateway.mjs" 2>/dev/null || true
sleep 1
psql -q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB"
psql -q -d "$DB" 2>/dev/null <<SQL
do \$\$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname='supabase_auth_admin') then create role supabase_auth_admin login superuser password 'auth'; end if;
  if not exists (select 1 from pg_roles where rolname='authenticator') then create role authenticator login noinherit password 'auth'; end if;
end \$\$;
grant anon, authenticated, service_role to authenticator;
create schema if not exists auth authorization supabase_auth_admin;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
SQL
cat > "$STACK/auth.env" <<ENV
GOTRUE_DB_DRIVER=postgres
DATABASE_URL=postgres://supabase_auth_admin:auth@127.0.0.1:54322/$DB?search_path=auth
GOTRUE_API_HOST=127.0.0.1
PORT=9999
API_EXTERNAL_URL=http://127.0.0.1:54321
GOTRUE_SITE_URL=http://localhost:3100
GOTRUE_JWT_SECRET=$JWT
GOTRUE_JWT_EXP=3600
GOTRUE_JWT_AUD=authenticated
GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
GOTRUE_JWT_ADMIN_ROLES=service_role
GOTRUE_MAILER_AUTOCONFIRM=true
GOTRUE_EXTERNAL_EMAIL_ENABLED=true
GOTRUE_DB_MIGRATIONS_PATH=$STACK/migrations
ENV
(cd "$STACK" && set -a && . ./auth.env && set +a && ./auth migrate > auth-migrate.log 2>&1)
(cd "$STACK" && set -a && . ./auth.env && set +a && nohup ./auth serve > auth.log 2>&1 &)
sleep 2
P="psql -v ON_ERROR_STOP=1 -q -d $DB"
$P -f "$HERE/supabase/test/supabase_stub.sql" 2>&1 | grep -v NOTICE || true
for f in "$HERE"/../supabase/migrations/0*.sql; do
  case "$(basename "$f")" in 0005_*|0006_*) continue;; esac
  $P -f "$f" 2>&1 | grep -v NOTICE || true
done
cat > "$STACK/pgrst.conf" <<CONF
db-uri = "postgres://authenticator:auth@127.0.0.1:54322/$DB"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$JWT"
server-port = 3001
server-host = "127.0.0.1"
db-extra-search-path = "public, extensions"
CONF
(cd "$STACK" && nohup ./postgrest pgrst.conf > pgrst.log 2>&1 &)
cp "$HERE/tests/e2e/gateway.mjs" "$STACK/gateway.mjs"
(cd "$STACK" && nohup node gateway.mjs > gw.log 2>&1 &)
node -e '
const { createHmac } = require("node:crypto");
const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const s = (role) => { const h = b({ alg: "HS256", typ: "JWT" }), p = b({ role, iss: "supabase", iat: 1700000000, exp: 2000000000 });
  return `${h}.${p}.${createHmac("sha256", process.argv[1]).update(`${h}.${p}`).digest("base64url")}`; };
console.log(`ANON=${s("anon")}\nSERVICE=${s("service_role")}`);' "$JWT" > "$STACK/keys.env"
sleep 2
curl -sf http://127.0.0.1:54321/auth/v1/health >/dev/null && echo "Stack bereit: http://127.0.0.1:54321 (Schlüssel in $STACK/keys.env)"
