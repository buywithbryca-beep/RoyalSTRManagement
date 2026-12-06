#!/usr/bin/env bash
# Starts the TenOuttaTen Analyzer sandbox on http://localhost:54329 with fresh data. Ctrl+C stops it and deletes everything.
# Needs: PostgreSQL 16 server binaries (Ubuntu: sudo apt install postgresql-16) and Deno 2 (https://deno.com).
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; ROOT="$HERE/../.."
BIN=${PG_BIN:-/usr/lib/postgresql/16/bin}; DENO=${DENO:-deno}
DIR=$(mktemp -d); SOCK=$(mktemp -d); chmod 777 "$DIR" "$SOCK"
as_pg() { if [ "$(id -un)" = postgres ]; then "$@"; else sudo -u postgres "$@"; fi; }
as_pg "$BIN/initdb" -D "$DIR/data" -U postgres -A trust >/dev/null
as_pg "$BIN/pg_ctl" -D "$DIR/data" -o "-k $SOCK -c listen_addresses=''" -l "$DIR/log" -w start >/dev/null
trap 'as_pg "$BIN/pg_ctl" -D "$DIR/data" -m immediate stop >/dev/null; rm -rf "$DIR" "$SOCK"' EXIT
P="psql -X -q -v ON_ERROR_STOP=1 -h $SOCK -U postgres -d postgres"
$P -f "$ROOT/supabase/tests/cleaner_analyzer/00_base.sql"
$P -f "$ROOT/supabase/migrations/20261205180000_0087_cleaner_analyzer.sql" 2>/dev/null
$P -f "$ROOT/supabase/prepared/0090_report_issue_section_check.sql"   # the sandbox runs report_issue as it will be after the final approval step
$P -f "$HERE/seed.sql"
cd "$HERE"
PGSOCK=$SOCK DENO_NO_PACKAGE_JSON=1 "$DENO" run --no-check --node-modules-dir=none --allow-env --allow-net --allow-read --allow-sys --allow-write="$SOCK" sandbox.ts
