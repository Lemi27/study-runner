#!/usr/bin/env bash
# Writes the SQL that takes the local database to schema.prisma as a new
# migration, without Prisma's interactive prompts. Read it before committing:
# migrations here may only add things.
#   npm run migrate:new -- add_something
set -euo pipefail
cd "$(dirname "$0")/.."
name=${1:?usage: npm run migrate:new -- <name>}
# An exported DATABASE_URL would win over .env, so drop it, then check .env.
unset DATABASE_URL
if ! grep -qE '^DATABASE_URL="?postgresql://[^@]*@(localhost|127\.0\.0\.1)[:/]' .env; then
  echo ".env doesn't point at a local database. Stopping." >&2; exit 1
fi
sql=$(npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script)
if grep -qE '\bDROP\b|\bRENAME\b|\bTRUNCATE\b|\bDELETE FROM\b' <<<"$sql"; then
  echo "$sql"; echo "Refusing: this migration removes or renames something." >&2; exit 1
fi
dir="prisma/migrations/$(date -u +%Y%m%d%H%M%S)_$name"
mkdir -p "$dir"; printf '%s\n' "$sql" > "$dir/migration.sql"
cat "$dir/migration.sql"
npx prisma migrate deploy && npx prisma generate
