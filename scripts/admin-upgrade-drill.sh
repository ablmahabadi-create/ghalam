#!/usr/bin/env bash
# تمرین ارتقای بانک نمونهٔ «قدیمی» (وضعیت پیش از RemoveDocumentInfrastructure) به آخرین migration.
# بانک نمونه شامل: کاربر، کتاب، فصل با متن ویرایش‌شده، نسخهٔ فصل، پیشنهاد فصل،
# چانک کتاب، سند مستقل با نسخه‌ها و پیشنهادهایش، و فایل DOCX اصلی است.
#
# نیازمندی: psql در PATH (یا PostgreSQL client tools).
# Usage: scripts/admin-upgrade-drill.sh [database]
# Env: ADMIN_TEST_HOST (127.0.0.1), ADMIN_TEST_PORT (55432), ADMIN_TEST_USER (postgres),
#      ADMIN_TEST_PASSWORD (optional)
#
# اگر هر تطبیقی پیش یا پس از ارتقا ناموفق باشد، اسکریپت با کد غیرصفر متوقف می‌شود و
# هیچ تلاش خودکاری برای بازگردانی/تعمیر انجام نمی‌دهد.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
db_name="${1:-qalam_admin_a01_old}"
host="${ADMIN_TEST_HOST:-127.0.0.1}"
port="${ADMIN_TEST_PORT:-55432}"
user="${ADMIN_TEST_USER:-postgres}"
target_migration="20261212120000_ReconcileUneditedChapters"

if [[ ! "$db_name" =~ ^qalam_admin_[a-z0-9_]+$ ]]; then
  echo "Refusing database name '$db_name': it must match ^qalam_admin_[a-z0-9_]+$" >&2
  exit 2
fi
if [[ "$host" != "127.0.0.1" && "$host" != "localhost" && "$host" != "::1" ]]; then
  echo "Refusing non-loopback host '$host'." >&2
  exit 2
fi
if [[ "$port" == "5432" && "${ALLOW_NON_TEST_PORT:-}" != "1" ]]; then
  echo "Refusing port 5432. Use an isolated test instance or set ALLOW_NON_TEST_PORT=1." >&2
  exit 2
fi
command -v psql >/dev/null || { echo "psql is required in PATH" >&2; exit 2; }
command -v python3 >/dev/null || { echo "python3 is required" >&2; exit 2; }

[[ -n "${ADMIN_TEST_PASSWORD:-}" ]] && export PGPASSWORD="$ADMIN_TEST_PASSWORD"
psql_run() { psql -X -q -v ON_ERROR_STOP=1 -h "$host" -p "$port" -U "$user" -At "$@"; }
psql_db() { psql_run -d "$db_name" "$@"; }

cs="Host=$host;Port=$port;Database=$db_name;Username=$user"
[[ -n "${ADMIN_TEST_PASSWORD:-}" ]] && cs="$cs;Password=$ADMIN_TEST_PASSWORD"

export DOTNET_ROOT="${DOTNET_ROOT:-/tmp/qalam-tools/dotnet}"
export PATH="$DOTNET_ROOT:$PATH"
export DOTNET_CLI_TELEMETRY_OPTOUT=1
export DOTNET_NOLOGO=1
db_tool() { dotnet run --project "$repo_root/backend/QalamAkhar.DbTool" --no-launch-profile -- "$@"; }

work="$(mktemp -d /tmp/qalam-upgrade-drill.XXXXXX)"
books_dir="$work/books"
mkdir -p "$books_dir"
trap 'rm -rf "$work"' EXIT

book_id="11111111-1111-4111-8111-111111111111"
chunk_id="22222222-2222-4222-8222-222222222222"
chapter_id="33333333-3333-4333-8333-333333333333"
revision_id="44444444-4444-4444-8444-444444444444"
suggestion_id="55555555-5555-4555-8555-555555555555"
doc_id="66666666-6666-4666-8666-666666666666"
doc_version_1="77777777-7777-4777-8777-777777777771"
doc_version_2="77777777-7777-4777-8777-777777777772"
doc_suggestion_id="88888888-8888-4888-8888-888888888888"
chunk_suggestion_id="99999999-9999-4999-8999-999999999999"
user_id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
file_path="$books_dir/$book_id.docx"

echo "== 1) build old-state fixture DOCX and fresh database $db_name"
python3 "$repo_root/frontend/e2e/synthetic_book.py" "متن اصلی کتاب آزمایشی" > "$file_path"
file_hash_before="$(sha256sum "$file_path" | cut -d' ' -f1)"

psql_run -d postgres -c "DROP DATABASE IF EXISTS \"$db_name\"" -c "CREATE DATABASE \"$db_name\"" >/dev/null
db_tool migrate --connection "$cs" --yes --target "$target_migration"
migration_count_old="$(psql_db -c 'SELECT count(*) FROM "__EFMigrationsHistory"')"
[[ "$migration_count_old" == "17" ]] || { echo "Expected 17 migrations before upgrade, got $migration_count_old" >&2; exit 1; }

echo "== 2) insert synthetic old-state rows"
psql_db <<SQL >/dev/null
INSERT INTO "Users" ("Id","Username","Email","PasswordHash","FullName","IsActive","CreatedAt","MustChangePassword")
VALUES ('$user_id','drill_owner','drill_owner@example.local','drill-hash-not-a-real-login','کاربر تمرین',true,now(),false);

INSERT INTO "BookDocuments" ("Id","UserId","Title","OriginalFilePath","OriginalFileName","TotalChunks","ProcessedChunks","LastEditedChunkIndex","Status","CreatedAt","IsDeleted","StyleGuideJson","StyleGuideRevision","EditorCursorOffset","EditorScrollRatio")
VALUES ('$book_id','$user_id','کتاب قدیمی تمرین','$file_path','old-book.docx',1,1,0,'Ready',now(),false,'{"font":"Vazirmatn"}','$revision_id'::uuid,0,0);

INSERT INTO "BookChunks" ("Id","BookDocumentId","ChunkIndex","ChapterTitle","OriginalText","EditedText","WordCount","ElementMappingJson","Status","CreatedAt","IsReviewed")
VALUES ('$chunk_id','$book_id',0,'فصل یک','<p>متن اصلی</p>','<p>متن ویرایش‌شده</p>',2,'[{"p":1},{"p":2}]','Ready',now(),true);

INSERT INTO "Chapters" ("Id","BookId","Index","Title","OriginalHtml","CurrentHtml","CurrentRevisionId","WordCount","IsReviewed","ProcessingStatus","CreatedAt")
VALUES ('$chapter_id','$book_id',0,'فصل یک','<p>متن اصلی</p>','<p>متن ویرایش‌شده</p>',NULL,2,true,'Ready',now());

INSERT INTO "ChapterRevisions" ("Id","ChapterId","Html","PlainText","Reason","CreatedAt")
VALUES ('$revision_id','$chapter_id','<p>متن ویرایش‌شده</p>','متن ویرایش‌شده','Save',now());

UPDATE "Chapters" SET "CurrentRevisionId"='$revision_id' WHERE "Id"='$chapter_id';

INSERT INTO "Suggestions" ("Id","ChapterId","RevisionId","Category","Severity","Start","End","OriginalText","SuggestedText","Explanation","Status","Source","RuleId","CreatedAt")
VALUES ('$suggestion_id','$chapter_id','$revision_id','Spelling','Medium',0,3,'متن','متن','پیشنهاد آزمایشی','Pending','Rule','DRILL-1',now());

INSERT INTO "Documents" ("Id","UserId","Title","Content","OverallScore","WordCount","CreatedAt","IsDeleted","ContentRevision")
VALUES ('$doc_id','$user_id','سند مستقل قدیمی','<p>محتوای سند مستقل برای آرشیو</p>',80,5,now(),false,'$revision_id'::uuid);

INSERT INTO "DocumentVersions" ("Id","DocumentId","VersionNumber","Title","Content","WordCount","OverallScore","CreatedAt")
VALUES ('$doc_version_1','$doc_id',1,'سند مستقل قدیمی','<p>نسخهٔ یک سند</p>',4,70,now()),
       ('$doc_version_2','$doc_id',2,'سند مستقل قدیمی','<p>نسخهٔ دو سند</p>',4,80,now());

INSERT INTO "DocumentSuggestions" ("Id","DocumentId","Category","Status","Severity","Title","RuleId","StartOffset","EndOffset","OriginalText","SuggestedText","Explanation","CreatedAt")
VALUES ('$doc_suggestion_id','$doc_id','Spelling','Pending','Medium','پیشنهاد سند','DRILL-2',0,3,'سند','سند','توضیح آزمایشی',now());

INSERT INTO "ChunkSuggestions" ("Id","BookChunkId","Category","Status","StartOffset","EndOffset","OriginalText","SuggestedText","Explanation","CreatedAt")
VALUES ('$chunk_suggestion_id','$chunk_id','Spelling','Pending',0,3,'متن','متن','توضیح چانک',now());
SQL

echo "== 3) capture pre-upgrade manifest"
pre_counts="$(psql_db -c "SELECT 'Users='||(SELECT count(*) FROM \"Users\")||' Books='||(SELECT count(*) FROM \"BookDocuments\")||' Chunks='||(SELECT count(*) FROM \"BookChunks\")||' Chapters='||(SELECT count(*) FROM \"Chapters\")||' Revisions='||(SELECT count(*) FROM \"ChapterRevisions\")||' Suggestions='||(SELECT count(*) FROM \"Suggestions\")||' Documents='||(SELECT count(*) FROM \"Documents\")||' DocVersions='||(SELECT count(*) FROM \"DocumentVersions\")||' DocSuggestions='||(SELECT count(*) FROM \"DocumentSuggestions\")||' ChunkSuggestions='||(SELECT count(*) FROM \"ChunkSuggestions\")")"
echo "   $pre_counts"

expected_archive="$(psql_db -c "SELECT jsonb_build_object('document', to_jsonb(d), 'versions', COALESCE((SELECT jsonb_agg(to_jsonb(v) ORDER BY v.\"VersionNumber\") FROM \"DocumentVersions\" v WHERE v.\"DocumentId\"=d.\"Id\"), '[]'::jsonb), 'suggestions', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM \"DocumentSuggestions\" s WHERE s.\"DocumentId\"=d.\"Id\"), '[]'::jsonb)) FROM \"Documents\" d WHERE d.\"BookChunkId\" IS NULL AND d.\"Id\"='$doc_id'")"
psql_db -c "SELECT \"CurrentHtml\" FROM \"Chapters\" WHERE \"Id\"='$chapter_id'" > "$work/chapter-before.txt"
psql_db -c "SELECT \"Html\" FROM \"ChapterRevisions\" WHERE \"Id\"='$revision_id'" > "$work/revision-before.txt"
psql_db -c "SELECT \"RevisionId\"::text||'|'||\"SuggestedText\" FROM \"Suggestions\" WHERE \"Id\"='$suggestion_id'" > "$work/suggestion-before.txt"
psql_db -c "SELECT \"Page\":text" >/dev/null 2>&1 || true
psql_db -c "SELECT \"ElementMappingJson\" FROM \"BookChunks\" WHERE \"Id\"='$chunk_id'" > "$work/mapping-before.txt"

echo "== 4) upgrade to latest migration"
db_tool migrate --connection "$cs" --yes
migration_count_new="$(psql_db -c 'SELECT count(*) FROM "__EFMigrationsHistory"')"
last_migration="$(psql_db -c 'SELECT "MigrationId" FROM "__EFMigrationsHistory" ORDER BY "MigrationId" DESC LIMIT 1')"
[[ "$migration_count_new" == "18" ]] || { echo "STOP: expected 18 migrations after upgrade, got $migration_count_new" >&2; exit 1; }
[[ "$last_migration" == *RemoveDocumentInfrastructure ]] || { echo "STOP: last migration is $last_migration" >&2; exit 1; }

echo "== 5) verify post-upgrade data, links, archive payload and file hash"
fail=0
check_eq() { # label expected actual
  if [[ "$2" == "$3" ]]; then echo "   OK  $1"; else echo "   FAIL $1: expected [$2] got [$3]"; fail=1; fi
}

post_book="$(psql_db -c "SELECT \"Title\"||'|'||\"OwnerUserId\"||'|'||\"OriginalFileKey\"||'|'||\"StyleGuideJson\"||'|'||\"StyleGuideRevision\" FROM \"Books\" WHERE \"Id\"='$book_id'")"
check_eq "Books row preserved (title/owner/file key/style guide)" "کتاب قدیمی تمرین|$user_id|$file_path|{\"font\":\"Vazirmatn\"}|$revision_id" "$post_book"

post_chapter_html="$(psql_db -c "SELECT \"CurrentHtml\" FROM \"Chapters\" WHERE \"Id\"='$chapter_id'")"
check_eq "Chapter edited text preserved" "$(cat "$work/chapter-before.txt")" "$post_chapter_html"
post_chapter_rev="$(psql_db -c "SELECT \"CurrentRevisionId\" FROM \"Chapters\" WHERE \"Id\"='$chapter_id'")"
check_eq "Chapter revision link preserved" "$revision_id" "$post_chapter_rev"
post_mapping="$(psql_db -c "SELECT \"ElementMappingJson\" FROM \"Chapters\" WHERE \"Id\"='$chapter_id'")"
check_eq "Chapter ElementMappingJson backfilled from BookChunks" "$(cat "$work/mapping-before.txt")" "$post_mapping"

post_revision="$(psql_db -c "SELECT \"ChapterId\"||'|'||\"Html\" FROM \"ChapterRevisions\" WHERE \"Id\"='$revision_id'")"
check_eq "ChapterRevision link and content preserved" "$chapter_id|$(cat "$work/revision-before.txt")" "$post_revision"

post_suggestion="$(psql_db -c "SELECT \"ChapterId\"||'|'||\"RevisionId\"||'|'||\"SuggestedText\" FROM \"Suggestions\" WHERE \"Id\"='$suggestion_id'")"
check_eq "Suggestion link to chapter and revision preserved" "$chapter_id|$revision_id|متن" "$post_suggestion"

archive_row_count="$(psql_db -c 'SELECT count(*) FROM "OrphanDocumentArchive"')"
check_eq "Standalone document archived (one row)" "1" "$archive_row_count"
archive_payload="$(psql_db -c "SELECT \"Payload\" FROM \"OrphanDocumentArchive\" WHERE \"Id\"='$doc_id'")"
printf '%s' "$expected_archive" > "$work/expected.json"
printf '%s' "$archive_payload" > "$work/actual.json"
if python3 - "$work/expected.json" "$work/actual.json" <<'PY'
import json,sys
a=json.load(open(sys.argv[1])); b=json.load(open(sys.argv[2]))
assert a==b, "archive payload differs from pre-upgrade standalone document/versions/suggestions"
PY
then echo "   OK  OrphanDocumentArchive payload equals pre-upgrade document+versions+suggestions"; else echo "   FAIL archive payload mismatch"; fail=1; fi

for dropped in Documents DocumentVersions DocumentSuggestions BookChunks ChunkSuggestions; do
  exists="$(psql_db -c "SELECT to_regclass('\"$dropped\"') IS NOT NULL")"
  if [[ "$exists" == "f" ]]; then echo "   OK  old table dropped: $dropped"; else echo "   FAIL old table still exists: $dropped"; fail=1; fi
done

file_hash_after="$(sha256sum "$file_path" | cut -d' ' -f1)"
check_eq "Original DOCX hash unchanged" "$file_hash_before" "$file_hash_after"
orphans="$(psql_db -c "SELECT count(*) FROM \"Chapters\" c LEFT JOIN \"Books\" b ON b.\"Id\"=c.\"BookId\" WHERE b.\"Id\" IS NULL")"
check_eq "No orphaned Chapters" "0" "$orphans"
rev_orphans="$(psql_db -c "SELECT count(*) FROM \"ChapterRevisions\" r LEFT JOIN \"Chapters\" c ON c.\"Id\"=r.\"ChapterId\" WHERE c.\"Id\" IS NULL")"
check_eq "No orphaned ChapterRevisions" "0" "$rev_orphans"
sug_orphans="$(psql_db -c "SELECT count(*) FROM \"Suggestions\" s LEFT JOIN \"Chapters\" c ON c.\"Id\"=s.\"ChapterId\" WHERE c.\"Id\" IS NULL")"
check_eq "No orphaned Suggestions" "0" "$sug_orphans"

if [[ "$fail" != "0" ]]; then
  echo "UPGRADE DRILL FAILED — do not use this database; no automatic repair was attempted." >&2
  exit 1
fi

echo "UPGRADE DRILL OK — $pre_counts -> migrations=$migration_count_new, archive rows=$archive_row_count, file sha256=$file_hash_after"
