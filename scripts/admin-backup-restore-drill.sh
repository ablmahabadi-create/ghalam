#!/usr/bin/env bash
# تمرین backup و restore بانک و فایل‌های کتاب در یک مقصد آزمایشی دوم.
# - بانک مبدأ: qalam_admin_a01_backup_src (ایزوله، ساخته‌شده از صفر با migration واقعی + seed)
# - بانک مقصد: qalam_admin_a01_restore
# - فایل DOCX اصلی در مسیر کتابخانهٔ محلی ساخته می‌شود؛ پس از backup، نسخهٔ پشتیبان
#   جایگزین پوشهٔ اصلی می‌شود (مثل CI) و بازشدن DOCX و نسخه‌های فصل از بانک بازیابی‌شده بررسی می‌شود.
#
# نیازمندی: pg_dump، pg_restore، psql، python3 در PATH.
# Usage: scripts/admin-backup-restore-drill.sh
# Env: ADMIN_TEST_HOST (127.0.0.1), ADMIN_TEST_PORT (55432), ADMIN_TEST_USER (postgres),
#      ADMIN_TEST_PASSWORD (optional)
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
src_db="${ADMIN_BACKUP_SOURCE_DB:-qalam_admin_a01_backup_src}"
dst_db="${ADMIN_BACKUP_DEST_DB:-qalam_admin_a01_restore}"
host="${ADMIN_TEST_HOST:-127.0.0.1}"
port="${ADMIN_TEST_PORT:-55432}"
user="${ADMIN_TEST_USER:-postgres}"

for name in "$src_db" "$dst_db"; do
  [[ "$name" =~ ^qalam_admin_[a-z0-9_]+$ ]] || { echo "Refusing database name '$name'." >&2; exit 2; }
done
[[ "$src_db" != "$dst_db" ]] || { echo "Source and destination databases must differ." >&2; exit 2; }
if [[ "$host" != "127.0.0.1" && "$host" != "localhost" && "$host" != "::1" ]]; then
  echo "Refusing non-loopback host '$host'." >&2
  exit 2
fi
if [[ "$port" == "5432" && "${ALLOW_NON_TEST_PORT:-}" != "1" ]]; then
  echo "Refusing port 5432. Use an isolated test instance or set ALLOW_NON_TEST_PORT=1." >&2
  exit 2
fi
for bin in psql pg_dump pg_restore python3; do
  command -v "$bin" >/dev/null || { echo "$bin is required in PATH" >&2; exit 2; }
done

[[ -n "${ADMIN_TEST_PASSWORD:-}" ]] && export PGPASSWORD="$ADMIN_TEST_PASSWORD"
psql_run() { psql -X -q -v ON_ERROR_STOP=1 -h "$host" -p "$port" -U "$user" -At "$@"; }
psql_src() { psql_run -d "$src_db" "$@"; }
psql_dst() { psql_run -d "$dst_db" "$@"; }

src_cs="Host=$host;Port=$port;Database=$src_db;Username=$user"
[[ -n "${ADMIN_TEST_PASSWORD:-}" ]] && src_cs="$src_cs;Password=$ADMIN_TEST_PASSWORD"

export DOTNET_ROOT="${DOTNET_ROOT:-/tmp/qalam-tools/dotnet}"
export PATH="$DOTNET_ROOT:$PATH"
export DOTNET_CLI_TELEMETRY_OPTOUT=1
export DOTNET_NOLOGO=1
db_tool() { dotnet run --project "$repo_root/backend/QalamAkhar.DbTool" --no-launch-profile -- "$@"; }

work="$(mktemp -d /tmp/qalam-backup-drill.XXXXXX)"
books_dir="$work/books"
backup_books="$work/backup-books"
restore_hook_done=0
restore_original_books() {
  if [[ "$restore_hook_done" == "1" && -d "$books_dir" ]]; then
    rm -rf -- "$books_dir"
  fi
  if [[ -d "$work/source-books-original" ]]; then
    mv -- "$work/source-books-original" "$books_dir" 2>/dev/null || true
  fi
}
trap 'restore_original_books; rm -rf "$work"' EXIT

book_id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
chapter_id="cccccccc-cccc-4ccc-8ccc-cccccccccccc"
revision_id="dddddddd-dddd-4ddd-8ddd-dddddddddddd"
suggestion_id="eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"
file_path="$books_dir/$book_id.docx"
exported_text="متن کتاب آزمایشی برای پشتیبان‌گیری"

echo "== 1) prepare source database $src_db and DOCX file"
mkdir -p "$books_dir"
python3 "$repo_root/frontend/e2e/synthetic_book.py" "$exported_text" > "$file_path"
file_hash="$(sha256sum "$file_path" | cut -d' ' -f1)"

psql_run -d postgres -c "DROP DATABASE IF EXISTS \"$src_db\"" -c "DROP DATABASE IF EXISTS \"$dst_db\"" \
  -c "CREATE DATABASE \"$src_db\"" >/dev/null
AdminSeed__Password="DrillOnly!Pass12345" AdminSeed__ResetPassword=false \
  db_tool setup --connection "$src_cs" --yes

psql_src <<SQL >/dev/null
INSERT INTO "Users" ("Id","Username","Email","PasswordHash","FullName","IsActive","CreatedAt","MustChangePassword")
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab','backup_owner','backup_owner@example.local','drill-hash-not-a-real-login','کاربر پشتیبان',true,now(),false);

INSERT INTO "Books" ("Id","OwnerUserId","Title","Status","OriginalFileName","OriginalFileKey","TotalChunks","ProcessedChunks","LastEditedChunkIndex","EditorCursorOffset","EditorScrollRatio","StyleGuideRevision","CreatedAt","IsDeleted")
VALUES ('$book_id','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab','کتاب پشتیبان تمرین','Ready','backup.docx','$file_path',1,1,0,0,0,'$revision_id'::uuid,now(),false);

INSERT INTO "Chapters" ("Id","BookId","Index","Title","OriginalHtml","CurrentHtml","CurrentRevisionId","WordCount","IsReviewed","ProcessingStatus","ElementMappingJson","CreatedAt")
VALUES ('$chapter_id','$book_id',0,'فصل یک','<p>متن نخست کتاب آزمایشی است.</p>','<p>متن ویرایش‌شدهٔ پشتیبان</p>',NULL,3,true,'Ready','[{"p":1}]',now());

INSERT INTO "ChapterRevisions" ("Id","ChapterId","Html","PlainText","Reason","CreatedAt")
VALUES ('$revision_id','$chapter_id','<p>متن ویرایش‌شدهٔ پشتیبان</p>','متن ویرایش‌شدهٔ پشتیبان','Save',now());

UPDATE "Chapters" SET "CurrentRevisionId"='$revision_id' WHERE "Id"='$chapter_id';

INSERT INTO "Suggestions" ("Id","ChapterId","RevisionId","Category","Severity","Start","End","OriginalText","SuggestedText","Explanation","Status","Source","RuleId","CreatedAt")
VALUES ('$suggestion_id','$chapter_id','$revision_id','Spelling','Medium',0,3,'متن','متن','پیشنهاد پشتیبان','Pending','Rule','BACKUP-1',now());
SQL

counts_sql="SELECT 'Users='||(SELECT count(*) FROM \"Users\")||' Roles='||(SELECT count(*) FROM \"Roles\")||' Permissions='||(SELECT count(*) FROM \"Permissions\")||' MenuItems='||(SELECT count(*) FROM \"MenuItems\")||' Books='||(SELECT count(*) FROM \"Books\")||' Chapters='||(SELECT count(*) FROM \"Chapters\")||' ChapterRevisions='||(SELECT count(*) FROM \"ChapterRevisions\")||' Suggestions='||(SELECT count(*) FROM \"Suggestions\")||' Migrations='||(SELECT count(*) FROM \"__EFMigrationsHistory\")"
src_counts="$(psql_src -c "$counts_sql")"
src_chapter="$(psql_src -c "SELECT \"CurrentHtml\"||'|'||\"CurrentRevisionId\"::text FROM \"Chapters\" WHERE \"Id\"='$chapter_id'")"
src_revision="$(psql_src -c "SELECT \"Html\" FROM \"ChapterRevisions\" WHERE \"Id\"='$revision_id'")"
echo "   source: $src_counts"

echo "== 2) backup database and files (quiescent drill database)"
backup_started="$(date +%s)"
pg_dump -h "$host" -p "$port" -U "$user" -Fc -f "$work/db.dump" "$src_db"
cp -a -- "$books_dir" "$backup_books"
backup_finished="$(date +%s)"
backup_seconds=$((backup_finished - backup_started))
backup_hash="$(sha256sum "$backup_books/$book_id.docx" | cut -d' ' -f1)"
[[ "$backup_hash" == "$file_hash" ]] || { echo "Backup file hash mismatch" >&2; exit 1; }
echo "   dump size: $(du -h "$work/db.dump" | cut -f1), files: 1 DOCX, backup seconds: $backup_seconds"

echo "== 3) restore into second database $dst_db and file directory"
restore_started="$(date +%s)"
psql_run -d postgres -c "CREATE DATABASE \"$dst_db\"" >/dev/null
pg_restore -h "$host" -p "$port" -U "$user" -d "$dst_db" --no-owner --exit-on-error "$work/db.dump"

dst_counts="$(psql_dst -c "$counts_sql")"
dst_chapter="$(psql_dst -c "SELECT \"CurrentHtml\"||'|'||\"CurrentRevisionId\"::text FROM \"Chapters\" WHERE \"Id\"='$chapter_id'")"
dst_revision="$(psql_dst -c "SELECT \"Html\" FROM \"ChapterRevisions\" WHERE \"Id\"='$revision_id'")"
dst_key="$(psql_dst -c "SELECT \"OriginalFileKey\" FROM \"Books\" WHERE \"Id\"='$book_id'")"

# Simulate restoring files: move original directory away, put the backup copy at the stored path.
mv -- "$books_dir" "$work/source-books-original"
cp -a -- "$backup_books" "$books_dir"
restore_hook_done=1
restored_hash="$(sha256sum "$books_dir/$book_id.docx" | cut -d' ' -f1)"

check_eq() {
  if [[ "$2" == "$3" ]]; then echo "   OK  $1"; else echo "   FAIL $1: expected [$2] got [$3]"; exit 1; fi
}
check_eq "Restored DB row counts equal source" "$src_counts" "$dst_counts"
check_eq "Restored chapter text and revision link equal source" "$src_chapter" "$dst_chapter"
check_eq "Restored chapter revision HTML equal source" "$src_revision" "$dst_revision"
check_eq "Restored book file key points to restored DOCX" "$file_path" "$dst_key"
check_eq "Restored DOCX sha256 equals backup" "$file_hash" "$restored_hash"

# Open the restored DOCX (zip container + document.xml text) and the restored revision versions.
python3 - "$books_dir/$book_id.docx" "$exported_text" <<'PY'
import sys, zipfile
path, expected = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(path) as doc:
    names = doc.namelist()
    assert 'word/document.xml' in names, 'word/document.xml missing from restored DOCX'
    xml = doc.read('word/document.xml').decode('utf-8')
    assert expected in xml, 'restored DOCX text not found'
print('   OK  Restored DOCX opens and contains expected text')
PY
[[ -f "$books_dir/$book_id.docx" ]] && [[ -n "$dst_revision" ]] && echo "   OK  Chapter revision opens after restore (non-empty HTML)"

restore_finished="$(date +%s)"
restore_seconds=$((restore_finished - restore_started))

echo "BACKUP/RESTORE DRILL OK — backup ${backup_seconds}s, restore(database+files) ${restore_seconds}s; $dst_counts; DOCX sha256=$restored_hash"
echo "LIMITATION: verified at database/file level on an isolated loopback instance; HTTP export via a running API was not part of this drill."
