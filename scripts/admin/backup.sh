#!/usr/bin/env bash
# NAFEER DIGITAL admin: database backup.
#
#   SUPABASE_DB_URL='postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres' \
#     bash scripts/admin/backup.sh [output-dir]
#
# Writes <output-dir>/nafeer-db-YYYY-MM-DD-HHMMSS.sql.gz (default output-dir: ./backups) containing the
# public schema (admin users, roles, applications, CMS content, settings, activity log) plus the auth schema
# (team sign-in accounts). Needs pg_dump 15+ (same major version as the Supabase Postgres, or newer).
# Copy the connection string from Supabase -> Project Settings -> Database -> Connection string (Session pooler).
# Keep backups private: they contain applicant personal data.
#
# Storage note: pg_dump does NOT include uploaded files. CVs/letters/photos live in the private
# "applicant-docs" bucket and website images in "public-media". Back them up separately, e.g. with the
# Supabase CLI:  supabase storage cp -r ss:///applicant-docs ./backups/applicant-docs --experimental
#           and  supabase storage cp -r ss:///public-media   ./backups/public-media   --experimental
# (or download from the dashboard). Paid Supabase plans also take daily backups automatically.
set -euo pipefail

if [[ -z "${SUPABASE_DB_URL:-}" ]]; then
  echo "Set SUPABASE_DB_URL to the Postgres connection string (see the comment at the top of this file)." >&2
  exit 1
fi
command -v pg_dump >/dev/null || { echo "pg_dump is not installed (install the PostgreSQL client tools)." >&2; exit 1; }

OUT_DIR="${1:-backups}"
mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"
STAMP="$(date -u +%Y-%m-%d-%H%M%S)"
FILE="$OUT_DIR/nafeer-db-$STAMP.sql.gz"

umask 077
pg_dump "$SUPABASE_DB_URL" \
  --schema=public --schema=auth \
  --no-owner --no-privileges --quote-all-identifiers \
  | gzip -9 > "$FILE"

# sanity check: the archive must be readable and contain the core tables
if ! gzip -t "$FILE" || ! zgrep -q 'CREATE TABLE "public"."applications"' "$FILE"; then
  echo "Backup looks incomplete: $FILE" >&2
  exit 1
fi
echo "Database backup written: $FILE ($(du -h "$FILE" | cut -f1))"
echo "Reminder: uploaded files (applicant-docs, public-media buckets) are not in this file. See the storage note in this script."
