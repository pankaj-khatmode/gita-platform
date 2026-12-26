#!/usr/bin/env bash
# Applies migrations + RLS tests to a scratch Postgres. Usage: PGURL=postgres://... scripts/test-db.sh
set -euo pipefail
psql "$PGURL" -q -v ON_ERROR_STOP=1 -c 'drop schema if exists public cascade; drop schema if exists auth cascade; drop schema if exists storage cascade; drop role if exists anon; drop role if exists authenticated; create schema public;'
psql "$PGURL" -q -v ON_ERROR_STOP=1 -f supabase/tests/00_supabase_stubs.sql $(printf -- '-f %s ' supabase/migrations/*.sql) -f supabase/tests/rls_test.sql -f supabase/tests/review_workflow_test.sql -f supabase/tests/voice_system_test.sql -f supabase/tests/feedback_guides_test.sql -o /dev/null
