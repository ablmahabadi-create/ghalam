# نقطه ادامه (HANDOFF)

آخرین به‌روزرسانی (UTC): 2026-12-16T20:40Z

## محیط

- پوشه: `/workspace/chats/444e45405d9522e80cde2f0f` — شاخه `freebuff/444e45405d9522e80cde2f0f` — commit پایه `3785695` (`intial`).
- Node `v24.22.1`، npm موجود. وابستگی `frontend/node_modules` با `corepack pnpm@10.34.9 install --frozen-lockfile` نصب شده است.
- .NET SDK `10.0.405` در `/tmp/qalam-tools/dotnet` (خارج از مخزن؛ اگر ماشین بازنشانی شد، دوباره نصب کنید):
  ```bash
  bash dotnet-install.sh --channel 10.0 --install-dir /tmp/qalam-tools/dotnet
  export DOTNET_ROOT=/tmp/qalam-tools/dotnet PATH=/tmp/qalam-tools/dotnet:$PATH
  ```
- PostgreSQL `17.12` embedded در `/tmp/qalam-tools/pg`؛ سرور ایزوله روی `127.0.0.1:55432`، data `/tmp/qalam-tools/pgdata`، socket `/tmp/qalam-tools/pgsock`، کاربر `postgres` با `trust`.
  ```bash
  /tmp/qalam-tools/pg/bin/pg_ctl -D /tmp/qalam-tools/pgdata -o "-p 55432 -k /tmp/qalam-tools/pgsock -h 127.0.0.1" -l /tmp/qalam-tools/pg.log start
  ```
- ابزار کلاینت PostgreSQL (`psql`, `pg_dump`, `pg_restore`, `createdb`, `dropdb`) در `/tmp/qalam-tools/pgclient/bin` (wrapper با `LD_LIBRARY_PATH` به `/tmp/qalam-tools/pgclient-deb/libpqroot/usr/lib/x86_64-linux-gnu`). برای استفاده: `export PATH=/tmp/qalam-tools/pgclient/bin:$PATH`. اگر از بین رفت، از `apt.postgresql.org` بسته‌های `postgresql-client-17` و `libpq5` (Ubuntu 24.04) را دانلود و با `dpkg-deb -x` استخراج کنید (DEC-009).
- ابزار SQL/DB: `backend/QalamAkhar.DbTool` (در solution):
  `dotnet run --project backend/QalamAkhar.DbTool -- <create|migrate|seed|setup|sql> --connection "<cs>" --yes [--target <migration>] [--sql "<sql>"]`
  خروجی SQL فقط در stdout است؛ پیام‌های وضعیت در stderr.
- **هرگز** بدون تنظیم صریح `ConnectionStrings__Default` تست/API/DbTool اجرا نکنید؛ پیش‌فرض `appsettings.json` هنوز `localhost:5432/qalamakhar` است.
- بانک واقعی کاربر: هیچ تماسی نداشته و تغییر نکرده است.

## فاز جاری

- A00: تکمیل شد — ADM-000..003 => VERIFIED؛ ADM-004 نیز در A01 رفع و VERIFIED شد.
- A01: تکمیل شد — ADM-010..015 => VERIFIED (۶/۶).
- A02: تکمیل شد — ADM-020..023 => VERIFIED (۴/۴).
- A03 در جریان است: ADM-030، ADM-031 و ADM-032 VERIFIED؛ ADM-033 (AuditLog) و ADM-034 (رابط لاگ) باقی مانده‌اند.

## آخرین کار سالم

- `dotnet build backend/QalamAkhar.slnx` → 0 warning / 0 error.
- `dotnet test backend/QalamAkhar.Tests/QalamAkhar.Tests.csproj --no-build` با `ConnectionStrings__Default=Host=127.0.0.1;Port=55432;Database=qalam_admin_a00;Username=postgres` → **123 پاس، 0 شکست، 0 صرف‌نظر**؛ شامل ۸ تست `ChapterServiceTests` (ADM-021/022).
- `cd frontend && npx --no-install tsc --noEmit` → exit 0؛ `npm run test:proofreading` → 36/36؛ `npm run test:print-templates` → 13/13؛ `npm run test:editor-ui` → 8/8؛ `npx --no-install next build` → موفق.
- Playwright (mock): `npx playwright test e2e/book-safety.spec.ts` → 7/7 pass.
- Playwright (API واقعی، DB ایزوله `qalam_admin_a02`): `REAL_BOOK_API=1 ADMIN_SEED_PASSWORD_FILE=/tmp/qalam-admin-a02/admin-password.txt ADMIN_E2E_BOOKS_DIR=/tmp/qalam-admin-a02/api/App_Data/books npx playwright test e2e/real-book-api.spec.ts e2e/real-book-ownership.spec.ts` → 3/3 pass (کنترل هم‌زمانی ۴۰۹، جریان کامل مرورگر + خروجی Word، جداسازی مالکیت). جزئیات: `evidence/ADM-020..023.md`.
- `bash scripts/admin-test-db.sh qalam_admin_a04` / `admin-upgrade-drill.sh` / `admin-backup-restore-drill.sh` (A01) هنوز معتبرند؛ اسکریپت `frontend/e2e/backup-restore-ci.sh` به مسیر فصل به‌روز شد.
- `node scripts/admin-progress.mjs --check` → OK (۱۵/۴۸ VERIFIED پس از به‌روزرسانی CSV).

## بانک‌های ایزوله موجود روی 127.0.0.1:55432

`qalam_admin_a00` (تست‌ها)، `qalam_admin_a01`..`qalam_admin_a04` (تمرین اسکریپت تست)، `qalam_admin_a01_old` (ارتقایافته با داده ساختگی)، `qalam_admin_a01_backup_src` و `qalam_admin_a01_restore` (تمرین backup). همه ساختگی/ایزوله‌اند و هیچ‌کدام بانک واقعی نیستند.

## تصمیم‌ها و تغییرات کد A01

- `Program.cs` از `StartupDatabasePolicy` استفاده می‌کند: در Development پیش‌فرض اجرا؛ در Production/Staging فقط با `Database__RunMigrationsOnStartup=true`.
- `DbInitializer.SeedAsync` جدا شد؛ رمز اولیهٔ تولیدشده در فایل `App_Data/initial-admin-password.txt` (یا `AdminSeed:InitialPasswordFile`) نوشته می‌شود و در لاگ چاپ نمی‌شود. `AdminSeedOptions.InitialPasswordFile` اضافه شد.
- `AppDbContextFactory` از `ConnectionStrings__Default` استفاده می‌کند و دیگر hard-code به `qalamakhar` ندارد.
- پروژهٔ جدید `backend/QalamAkhar.DbTool` به `QalamAkhar.slnx` اضافه شد.
- تست `ConcurrencyPostgresTests` اصلاح شد (DEC-005). هیچ migration جدیدی ساخته نشد و مدل/snapshot تغییری نکرد.

## وضعیت A02 (خلاصه)

- ویرایشگر کاملاً فصل‌محور شد: `frontend/src/lib/editor/chapter-view.ts` + `editor/[id]/page.tsx` + `document-editor.tsx` + `versions-dialog.tsx`؛ `lib/api/documents.ts`، `use-document-creation.ts`، `ai-tab.tsx`، `insights-tab.tsx`، `doc-card.tsx` حذف شدند؛ تب‌های AI/insights چون سرویس واقعی نداشتند حذف شدند (DEC-010).
- ذخیره/بازگردانی با `expectedRevisionId` و ۴۰۹؛ پیشنهاد سرور با revision فصل و بررسی کهنگی؛ پیشنهاد محلی فقط مرورگری است (DEC-011).
- `chapterHtmlToEditorHtml`: خط‌های جدید خام شکل واردشدهٔ سرور را به پاراگراف واقعی تبدیل می‌کند تا نگاشت خروجی Word (۴۰۹ قبلی) حفظ شود (DEC-012).
- دیتابیس جدید ایزوله `qalam_admin_a02` برای E2E ساخته شد (بانک واقعی لمس نشد).

## قدم بعدی

1. `node scripts/admin-progress.mjs --check` (باید OK باشد).
2. ADM-033: پیاده‌سازی جدول `AuditLogs` طبق `DATABASE.md` بخش ۷.۱ با migration، سرویس ثبت اتمیک و رویداد شکست/۴۰۱/۴۰۳ بدون داده حساس. سپس ADM-034 (endpoint/صفحه فقط‌خواندنی لاگ).
3. در ADM-033/070 هنگام افزودن migration جدید، رابطهٔ EF برای `Book.OwnerUserId` و ستون‌های جدول‌های طراحی‌شده در `DATABASE.md` (ADM-011) را هم‌راستا کنید.

## موانع

- نبود root: همه ابزارها در `/tmp` نصب شده‌اند و بین نشست‌ها/بازنشانی ماشین ماندگار نیستند.
- `dotnet-ef 10.0.15` در `/tmp/qalam-tools/ef/dotnet-ef`؛ برای دستورهای متصل باید `ConnectionStrings__Default` به مقصد ایزوله تنظیم شود.
- Playwright/Chromium در `/tmp` و کش کاربر است: `npx playwright install chromium`؛ کتابخانه‌های X11/NSS/fontconfig از debs در `/tmp/qalam-tools/chrome-root` و `fonts.conf` در `/tmp/qalam-tools/fonts/fonts.conf`؛ اجرای تست با `LD_LIBRARY_PATH=$(cat /tmp/qalam-tools/chrome-libdirs.txt) FONTCONFIG_FILE=/tmp/qalam-tools/fonts/fonts.conf`. بدون `fonts.conf` تب مرورگر کرش می‌کند. جزئیات در `evidence/ADM-023.md` و `RUNBOOK.md`.
- اگر پس از بازنشانی runner سرور PostgreSQL وصل نشد: `/tmp/qalam-tools/pgsock/.s.PGSQL.55432*` و `/tmp/qalam-tools/pgdata/postmaster.pid` را پاک و دوباره start کنید.
