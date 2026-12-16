#!/usr/bin/env bash
# ساخت/به‌روزرسانی تکرارپذیر بانک اختصاصی تست «قلم آخر» با زنجیرهٔ واقعی migration و seed.
#
# Usage:
#   scripts/admin-test-db.sh [database]
# Env:
#   ADMIN_TEST_HOST (default 127.0.0.1)  — فقط loopback پذیرفته می‌شود
#   ADMIN_TEST_PORT (default 55432)
#   ADMIN_TEST_USER (default postgres)
#   ADMIN_TEST_PASSWORD (optional)
#   ADMIN_SEED_PASSWORD (default: generated per run, never printed)
#   ADMIN_TEST_SKIP_IDEMPOTENCY=1 — فقط ساخت/ارتقا، بدون تمرین اجرای دوباره seed
#
# Safety: فقط نام بانک با پیشوند qalam_admin_ و میزبان loopback و پورت غیر 5432
# (یا ALLOW_NON_TEST_PORT=1) پذیرفته می‌شود. این اسکریپت هرگز EnsureCreated را جای
# migration نمی‌گذارد و هرگز به بانک پیش‌فرض 5432/5432 وصل نمی‌شود.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
db_name="${1:-qalam_admin_a01}"
host="${ADMIN_TEST_HOST:-127.0.0.1}"
port="${ADMIN_TEST_PORT:-55432}"
user="${ADMIN_TEST_USER:-postgres}"
password="${ADMIN_TEST_PASSWORD:-}"

if [[ ! "$db_name" =~ ^qalam_admin_[a-z0-9_]+$ ]]; then
  echo "Refusing database name '$db_name': it must match ^qalam_admin_[a-z0-9_]+$" >&2
  exit 2
fi
if [[ "$host" != "127.0.0.1" && "$host" != "localhost" && "$host" != "::1" ]]; then
  echo "Refusing non-loopback host '$host'." >&2
  exit 2
fi
if [[ "$port" == "5432" && "${ALLOW_NON_TEST_PORT:-}" != "1" ]]; then
  echo "Refusing port 5432 (default PostgreSQL port). Use an isolated test instance or set ALLOW_NON_TEST_PORT=1." >&2
  exit 2
fi

cs="Host=$host;Port=$port;Database=$db_name;Username=$user"
if [[ -n "$password" ]]; then
  cs="$cs;Password=$password"
fi

if [[ -z "${ADMIN_SEED_PASSWORD:-}" ]]; then
  # رمز موقت فقط برای این تمرین تولید می‌شود و در خروجی چاپ نمی‌شود.
  ADMIN_SEED_PASSWORD="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
fi
export AdminSeed__Password="$ADMIN_SEED_PASSWORD"
# اجرای دوبارهٔ seed نباید رمز موجود را بازنویسی کند.
export AdminSeed__ResetPassword=false

export DOTNET_ROOT="${DOTNET_ROOT:-/tmp/qalam-tools/dotnet}"
export PATH="$DOTNET_ROOT:$PATH"
export DOTNET_CLI_TELEMETRY_OPTOUT=1
export DOTNET_NOLOGO=1

tool="dotnet run --project $repo_root/backend/QalamAkhar.DbTool --no-launch-profile --"
run_tool() { $tool "$@"; }

echo "== 1) setup: create + migrate (real migration chain) + seed on $host:$port/$db_name"
run_tool setup --connection "$cs" --yes

echo "== 2) first-run seeded counts (before customization)"
counts_sql="SELECT 'Users='||(SELECT count(*) FROM \"Users\")||' Roles='||(SELECT count(*) FROM \"Roles\")||' Permissions='||(SELECT count(*) FROM \"Permissions\")||' MenuItems='||(SELECT count(*) FROM \"MenuItems\")||' RolePermissions='||(SELECT count(*) FROM \"RolePermissions\")||' RoleMenuItems='||(SELECT count(*) FROM \"RoleMenuItems\")||' Migrations='||(SELECT count(*) FROM \"__EFMigrationsHistory\")"
first_counts="$(run_tool sql --connection "$cs" --sql "$counts_sql" | tail -n 1)"
echo "   $first_counts"

if [[ "${ADMIN_TEST_SKIP_IDEMPOTENCY:-}" == "1" ]]; then
  echo "OK (setup only)"
  exit 0
fi

echo "== 3) customize: change admin password hash + add custom permission and custom role grant"
custom_hash="$(run_tool sql --connection "$cs" --sql "UPDATE \"Users\" SET \"PasswordHash\"='custom-hash-marker', \"MustChangePassword\"=false WHERE \"Username\"='admin' RETURNING 'updated'")"
[[ "$custom_hash" == *updated* ]] || { echo "Failed to customize admin password" >&2; exit 1; }
run_tool sql --connection "$cs" --sql "INSERT INTO \"Permissions\" (\"Id\",\"Key\",\"Group\",\"Description\") VALUES (gen_random_uuid(),'Custom.Drill','Drill','مجوز سفارشی تمرین') ON CONFLICT (\"Key\") DO NOTHING" >/dev/null
run_tool sql --connection "$cs" --sql "INSERT INTO \"RolePermissions\" (\"RoleId\",\"PermissionId\",\"GrantedAt\") SELECT r.\"Id\", p.\"Id\", now() FROM \"Roles\" r, \"Permissions\" p WHERE r.\"Name\" IN ('Member','Admin') AND p.\"Key\"='Custom.Drill' ON CONFLICT DO NOTHING" >/dev/null
marker_sql="SELECT \"PasswordHash\"||'|'||(SELECT count(*) FROM \"Permissions\" WHERE \"Key\"='Custom.Drill')||'|'||(SELECT count(*) FROM \"RolePermissions\" rp JOIN \"Permissions\" p ON p.\"Id\"=rp.\"PermissionId\" JOIN \"Roles\" r ON r.\"Id\"=rp.\"RoleId\" WHERE p.\"Key\"='Custom.Drill') FROM \"Users\" WHERE \"Username\"='admin'"
marker_before="$(run_tool sql --connection "$cs" --sql "$marker_sql" | tail -n 1)"
echo "   marker before second seed: $marker_before"
before="$(run_tool sql --connection "$cs" --sql "$counts_sql" | tail -n 1)"
echo "   counts before second seed (including custom permission): $before"

echo "== 4) second seed (no setup/migrate) must not duplicate rows or reset password/custom permission"
run_tool seed --connection "$cs" --yes
after="$(run_tool sql --connection "$cs" --sql "$counts_sql" | tail -n 1)"
echo "   $after"
marker_after="$(run_tool sql --connection "$cs" --sql "$marker_sql" | tail -n 1)"
echo "   marker after second seed:  $marker_after"

[[ "$before" == "$after" ]] || { echo "FAIL: row counts changed after second seed" >&2; echo " before: $before" >&2; echo " after:  $after" >&2; exit 1; }
[[ "$marker_before" == "$marker_after" ]] || { echo "FAIL: admin password hash or custom permission changed after second seed" >&2; exit 1; }

dupes="$(run_tool sql --connection "$cs" --sql "SELECT count(*) FROM (SELECT \"Key\" FROM \"Permissions\" GROUP BY \"Key\" HAVING count(*)>1) d")"
[[ "$(echo "$dupes" | tail -n 1)" == "0" ]] || { echo "FAIL: duplicate permission keys" >&2; exit 1; }

echo "OK — setup + idempotent re-seed verified on $db_name"
