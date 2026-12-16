#!/usr/bin/env bash
# Isolated GitHub Actions smoke test only; not a production backup procedure.
set -euo pipefail
: "${CI:?CI only}" "${POSTGRES_CONTAINER:?missing disposable PostgreSQL container}"
[[ "$CI" == true ]] || { echo 'This test only runs in CI.' >&2; exit 1; }

api=http://127.0.0.1:5000
work=$(mktemp -d)
books="$(cd ../backend/QalamAkhar.Api && pwd)/App_Data/books"
original_books="$work/original-books"
restored_pid=''
cleanup() {
  if [[ -n "$restored_pid" ]]; then kill -- "-$restored_pid" 2>/dev/null || true; fi
  if [[ -d "$original_books" ]]; then
    rm -rf -- "$books"
    mv -- "$original_books" "$books"
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT

python3 e2e/synthetic_book.py > "$work/book.docx"
login=$(curl -fsS "$api/api/auth/login" -H 'Content-Type: application/json' -d "$(jq -n --arg password "$ADMIN_SEED_PASSWORD" '{usernameOrEmail:"admin",password:$password}')")
token=$(jq -er '.data.accessToken' <<< "$login")
if [[ $(jq -r '.data.user.mustChangePassword' <<< "$login") == true ]]; then
  changed_password="${ADMIN_SEED_PASSWORD}Changed!42"
  curl -fsS "$api/api/auth/change-password" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d "$(jq -n --arg current "$ADMIN_SEED_PASSWORD" --arg next "$changed_password" '{currentPassword:$current,newPassword:$next}')" >/dev/null
fi
upload=$(curl -fsS "$api/api/books/upload" -H "Authorization: Bearer $token" -F "file=@$work/book.docx;filename=backup-test.docx;type=application/vnd.openxmlformats-officedocument.wordprocessingml.document")
book_id=$(jq -er '.data.id' <<< "$upload")
for _ in {1..60}; do
  status=$(curl -fsS "$api/api/books/$book_id/status" -H "Authorization: Bearer $token" | jq -er '.data.status')
  [[ "$status" == Ready ]] && break
  [[ "$status" == Failed ]] && { echo 'Synthetic book failed processing' >&2; exit 1; }
  sleep 1
done
[[ "$status" == Ready ]]
chapter_id=$(curl -fsS "$api/api/books/$book_id/chapters" -H "Authorization: Bearer $token" | jq -er '.data[0].id')
chapter=$(curl -fsS "$api/api/books/$book_id/chapters/$chapter_id" -H "Authorization: Bearer $token")
revision=$(jq -er '.data.chapter.currentRevisionId' <<< "$chapter")
updated='<p>متن نخست کتاب آزمایشی است. ویرایش‌شدهٔ پشتیبان</p><p>این بند دوم کتاب آزمایشی است.</p>'
payload=$(jq -n --arg html "$updated" --arg expectedRevisionId "$revision" '{html:$html,expectedRevisionId:(if $expectedRevisionId == "null" then null else $expectedRevisionId end)}')
curl -fsS -X PUT "$api/api/books/$book_id/chapters/$chapter_id" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' -d "$payload" >/dev/null

# Quiesce the only API/worker before taking the DB and file copies. No user
# traffic or other writers exist in this disposable, single-instance CI job.
backend_pid=$(cat backend.pid)
kill -- "-$backend_pid"
for _ in {1..30}; do
  if ! curl -fsS --max-time 1 "$api/openapi/v1.json" >/dev/null 2>&1; then break; fi
  sleep 1
done
if curl -fsS --max-time 1 "$api/openapi/v1.json" >/dev/null 2>&1; then echo 'Backend did not stop' >&2; exit 1; fi

docker exec "$POSTGRES_CONTAINER" pg_dump -U postgres -Fc qalamakhar > "$work/db.dump"
cp -a -- "$books" "$work/books"
docker exec "$POSTGRES_CONTAINER" createdb -U postgres qalam_backup_test
docker exec -i "$POSTGRES_CONTAINER" pg_restore -U postgres -d qalam_backup_test --no-owner --exit-on-error < "$work/db.dump"

# The schema stores absolute paths. Restore files at the original CI path,
# but preserve the original directory and put it back in the EXIT trap.
mv -- "$books" "$original_books"
cp -a -- "$work/books" "$books"
cmp -- "$work/book.docx" "$books/$book_id.docx"
setsid dotnet run --project ../backend/QalamAkhar.Api --no-launch-profile > "$work/restore-backend.log" 2>&1 &
restored_pid=$!
ready=false
for _ in {1..120}; do
  if curl -fsS --max-time 1 "$api/openapi/v1.json" >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
if [[ "$ready" != true ]]; then cat "$work/restore-backend.log"; exit 1; fi

# Fetch restored edit and export through the real API backed by the restored DB.
restored=$(curl -fsS "$api/api/books/$book_id/chapters/$chapter_id" -H "Authorization: Bearer $token")
[[ "$(jq -er '.data.currentHtml' <<< "$restored")" == "$updated" ]]
curl -fsS "$api/api/books/$book_id/export" -H "Authorization: Bearer $token" -o "$work/export.docx"
python3 - "$work/export.docx" <<'PY'
import sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as doc:
    xml = doc.read('word/document.xml').decode('utf-8')
    assert 'ویرایش‌شدهٔ پشتیبان' in xml
    assert 'این بند دوم کتاب آزمایشی است.' in xml
print('Restored book, edit, original file and Word export verified.')
PY
