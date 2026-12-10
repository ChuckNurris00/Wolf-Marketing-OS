#!/usr/bin/env bash
# Baut eine frische lokale Testdatenbank (ohne Docker): Supabase-Ersatz + alle Migrationen des gemeinsamen Projekts.
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
PGHOST="${PGHOST:-127.0.0.1}"; PGPORT="${PGPORT:-54322}"; PGUSER="${PGUSER:-postgres}"; DB="${KOS_TEST_DB:-kos_test}"
export PGHOST PGPORT PGUSER
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
P="psql -v ON_ERROR_STOP=1 -q -d $DB"
$P -f "$HERE/supabase/test/supabase_stub.sql" 2>&1 | grep -v NOTICE || true
for f in "$HERE"/../supabase/migrations/0*.sql; do
  case "$(basename "$f")" in 0005_*) continue;; esac   # Extension pg_cron nur in Supabase (Funktionen sind im Stub)
  $P -f "$f" 2>&1 | grep -v NOTICE || true
done
echo "Testdatenbank $DB bereit"
