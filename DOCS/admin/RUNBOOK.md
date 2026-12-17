# راهنمای اجرا و بهره‌برداری (به‌روزشده در A01؛ تکمیل نهایی در ADM-093)

آخرین به‌روزرسانی (UTC): 2026-12-16

## ۱. پیش‌نیازها (طبق manifest)

- .NET SDK 10 (در `backend/global.json` نسخه `10.0.100` با rollForward؛ خط مبنا با `10.0.405` تست شد).
- Node.js 20.9+ (تست‌شده با `v24.22.1`)، pnpm با نسخه lockfile (`10.34.9` در CI).
- PostgreSQL (CI از `postgres:17` استفاده می‌کند؛ خط مبنا با `17.12` تست شد).
- برای تمرین‌های ADM-013/015: `psql`، `pg_dump`، `pg_restore` و `python3` در PATH.

## ۲. متغیرهای محیطی لازم (بدون مقدار واقعی)

| متغیر | نقش |
| --- | --- |
| `ConnectionStrings__Default` | رشته اتصال PostgreSQL؛ در تست اجباری باید به بانک ایزوله اشاره کند |
| `ASPNETCORE_ENVIRONMENT` | `Development` در تست/توسعه؛ `Production` در استقرار |
| `Database__RunMigrationsOnStartup` | `true`/`false`؛ اجرای migration/seed هنگام startup را صریح تعیین می‌کند |
| `AdminSeed__Password` | رمز اولیه مدیر (در CI تصادفی و در `GITHUB_ENV` نگهداری می‌شود) |
| `AdminSeed__ResetPassword` | فقط برای بازیابی دسترسی؛ پس از ورود موفق غیرفعال شود |
| `AdminSeed__InitialPasswordFile` | مسیر فایل یک‌بارمصرف رمز تولیدشده (پیش‌فرض `App_Data/initial-admin-password.txt`) |
| `ASPNETCORE_URLS` | آدرس شنود API (CI: `http://127.0.0.1:5000`) |
| `NEXT_PUBLIC_API_URL` | آدرس API برای فرانت (`frontend/.env.example`) |
| `PublisherExport__Language`, `PublisherExport__Trim` | اختیاری برای خروجی Word (طبق `backend/PUBLISHER-EXPORT.md`) |

## ۳. رفتار startup پس از ADM-014 (راهنمای جدا برای توسعه و تولید)

| محیط | پیش‌فرض بدون تنظیم | با `Database__RunMigrationsOnStartup` |
| --- | --- | --- |
| `Development` | migration + seed **اجرا می‌شود** | `false` = اجرا نمی‌شود؛ `true` = اجرا می‌شود |
| `Production` / `Staging` / سایر | migration + seed **اجرا نمی‌شود** | فقط `true` = اجرا می‌شود |

### مسیر توسعه (Development)

1. `ASPNETCORE_ENVIRONMENT=Development` و `ConnectionStrings__Default` را به بانک توسعه/تست ایزوله تنظیم کنید.
2. API را اجرا کنید؛ در startup `DbInitializer.InitializeAsync()` زنجیرهٔ واقعی migration و seed را اجرا می‌کند.
3. اگر `AdminSeed__Password` تنظیم نشده باشد، رمز تصادفی در فایل `App_Data/initial-admin-password.txt` (مجوز 600) نوشته می‌شود و **فقط مسیر فایل** در لاگ می‌آید؛ خود رمز در لاگ پایدار چاپ نمی‌شود. پس از اولین تغییر رمز، فایل را حذف کنید.
4. کاربر مدیر با `MustChangePassword=true` ساخته می‌شود؛ تا تغییر رمز فقط `/api/auth/me`، `/api/auth/change-password` و `/api/auth/logout` مجاز است. پس از تغییر رمز، مدیر قفل نمی‌شود.

### مسیر تولید (Production) — مهاجرت کنترل‌شده

1. **پیش از هر چیز** از بانک و پوشهٔ `App_Data/books` پشتیبان بگیرید (روش انجام‌شده در `scripts/admin-backup-restore-drill.sh` با `pg_dump -Fc` و کپی فایل‌ها؛ روش تولیدی در ADM-093 نهایی می‌شود).
2. migration را جدا از startup و به‌صورت کنترل‌شده اجرا کنید:
   ```bash
   export ConnectionStrings__Default="Host=<host>;Port=<port>;Database=<db>;Username=<user>;Password=<secret>"
   dotnet run --project backend/QalamAkhar.DbTool -- migrate --connection "$ConnectionStrings__Default" --yes
   dotnet run --project backend/QalamAkhar.DbTool -- seed --connection "$ConnectionStrings__Default" --yes
   ```
   ابزار `DbTool` تنها با تأیید صریح `--yes` (یا `QALAM_DB_CONFIRM=1`) و اتصال صریح کار می‌کند و بانک‌های سیستمی را رد می‌کند. `seed` idempotent است و با `AdminSeed__ResetPassword=false` (پیش‌فرض) رمز موجود را بازنویسی نمی‌کند.
3. API را بدون اجرای خودکار مهاجرت بالا بیاورید (در `Production` پیش‌فرض همین است؛ مطمئن شوید `Database__RunMigrationsOnStartup` تنظیم نشده یا `false` است).
4. اگر تیم به‌طور آگاهانه اجرای خودکار در تولید را می‌خواهد، باید `Database__RunMigrationsOnStartup=true` صریحاً تنظیم شود؛ بدون این پرچم هیچ migration/seed اجرا نمی‌شود و فقط پیام اطلاعاتی در لاگ می‌آید.

### ابزار زمان طراحی EF (`AppDbContextFactory`)

- دیگر به `localhost:5432/qalamakhar` وصل نمی‌شود. پیش از هر `dotnet ef database update` باید `ConnectionStrings__Default` را به مقصد صریح تنظیم کنید؛ در نبود آن رشته اتصال به یک بانک غیرموجود اشاره می‌کند و فرمان متصل شکست می‌خورد. فرمان‌های بدون اتصال (مثل `migrations has-pending-model-changes`) همچنان کار می‌کنند.

## ۴. اجرای تست در محیط ایزوله (تأییدشده در A00/A01)

```bash
# ۱) سرور ایزوله
/tmp/qalam-tools/pg/bin/pg_ctl -D /tmp/qalam-tools/pgdata \
  -o "-p 55432 -k /tmp/qalam-tools/pgsock -h 127.0.0.1" -l /tmp/qalam-tools/pg.log start
# ۲) بانک اختصاصی تست با زنجیرهٔ واقعی migration + seed (+ آزمون idempotency)
bash scripts/admin-test-db.sh qalam_admin_a04
# ۳) تست‌ها
export DOTNET_ROOT=/tmp/qalam-tools/dotnet PATH=/tmp/qalam-tools/dotnet:$PATH
export ConnectionStrings__Default="Host=127.0.0.1;Port=55432;Database=qalam_admin_a00;Username=postgres"
export ASPNETCORE_ENVIRONMENT=Development
dotnet build backend/QalamAkhar.slnx
dotnet test backend/QalamAkhar.slnx --no-build
cd frontend && npm run test:proofreading && npm run test:print-templates && npm run test:editor-ui && npx --no-install tsc --noEmit && npx --no-install next build
```

`scripts/admin-test-db.sh` فقط نام بانک `qalam_admin_*`، میزبان loopback و پورت غیر 5432 را می‌پذیرد؛ `AdminSeed__ResetPassword=false` را اجباری تنظیم می‌کند و پس از اجرای دوم `seed` شمارش رکوردها، hash رمز مدیر و مجوز سفارشی `Custom.Drill` را مقایسه می‌کند.

## ۵. تمرین‌های بازیابی و ارتقا (A01)

```bash
# psql/pg_dump/pg_restore باید در PATH باشند (در این محیط: /tmp/qalam-tools/pgclient/bin)
bash scripts/admin-upgrade-drill.sh qalam_admin_a01_old
bash scripts/admin-backup-restore-drill.sh
```

- تمرین ارتقا بانک قدیمی (وضعیت ۱۷ migration + داده ساختگی) را می‌سازد، به ۱۸ migration ارتقا می‌دهد و در صورت هر اختلاف با کد غیرصفر متوقف می‌شود (بدون تعمیر خودکار).
- تمرین backup/restore از `qalam_admin_a01_backup_src` با `pg_dump -Fc` پشتیبان می‌گیرد، در `qalam_admin_a01_restore` بازیابی می‌کند و DOCX و نسخهٔ فصل را بررسی می‌کند. محدودیت: بدون API زنده و خروجی Word.

## ۶. حافظه و گزارش مدیریت

- `node scripts/admin-progress.mjs` → بازتولید `DOCS/admin/PROGRESS.md`.
- `node scripts/admin-progress.mjs --check` → کنترل همگامی و اعتبار در CI.
- `node --test scripts/admin-progress.test.mjs` → تست خود اسکریپت.

## ۷. کارهای باقی‌مانده این راهنما

- نصب، ارتقای بانک واقعی با پشتیبان تأییدشده، rollback، عملیات متداول مدیر، خطایابی و محدودیت‌های استقرار → ADM-093.
- راه‌اندازی Windows (`start.ps1`, `scripts/start-api.ps1`, `scripts/start-web.ps1`) و Linux.


## آزمون مرورگر Playwright (افزوده در A02/ADM-023)

- نصب مرورگر: `cd frontend && npx --no-install playwright install chromium` (در کش کاربر، خارج از مخزن).
- کتابخانه‌های سیستمی بدون root: از بسته‌های Ubuntu 24.04 در `/tmp/qalam-tools/chrome-root` استخراج شد (همان روش DEC-009). فهرست مسیرها در `/tmp/qalam-tools/chrome-libdirs.txt`.
- فایل پیکربندی فونت: `/tmp/qalam-tools/fonts/fonts.conf` با `<dir>/usr/share/fonts/truetype/dejavu</dir>`؛ بدون آن تب مرورگر کرش می‌کند (`SkFontMgr_FontConfigInterface`).
- اجرای تست‌ها:
  `LD_LIBRARY_PATH=$(cat /tmp/qalam-tools/chrome-libdirs.txt) FONTCONFIG_FILE=/tmp/qalam-tools/fonts/fonts.conf npx --no-install playwright test e2e/book-safety.spec.ts`
- تست با API واقعی (بانک ایزولهٔ تازه، هرگز بانک واقعی):
  `REAL_BOOK_API=1 ADMIN_SEED_PASSWORD_FILE=<فایل رمز مدیر> ADMIN_E2E_BOOKS_DIR=<پوشهٔ uploads API> npx --no-install playwright test e2e/real-book-api.spec.ts e2e/real-book-ownership.spec.ts`
- قید: API باید با `ASPNETCORE_CONTENTROOT` روی پوشهٔ ایزوله و `ConnectionStrings__Default` فقط به بانک ایزوله اجرا شود؛ Next با build تولیدی (`npm run start`) روی 3000.
- این ابزارها بین بازنشانی ماشین ماندگار نیستند؛ `evidence/ADM-023.md` مراحل بازسازی را دارد.

## ADM-093 — راهنمای عملیات (خلاصه)

### پیش‌نیاز
- .NET SDK 10، PostgreSQL 17، Node 24.
- متغیرهای لازم: `CONVEX_DEPLOY_KEY` (در صورت استقرار)، `ConnectionStrings__Default`.

### راه‌اندازی Linux
1. نصب ابزارها در `/tmp/qalam-tools`.
2. اجرای PostgreSQL روی 127.0.0.1:55432.
3. اجرای migration: `dotnet ef database update`.
4. Seed: `dotnet run --project backend/QalamAkhar.DbTool -- setup --connection "..." --yes`.
5. اجرای API و Frontend.

### راه‌اندازی Windows
- همان مراحل با مسیرهای ویندوزی.

### backup/restore
- استفاده از pg_dump/pg_restore یا DbTool.
- فایل‌های اصلی در storage path.

### rollback
- بازگشت به commit قبلی و اجرای migrationهای قبلی.

### محدودیت‌ها
- بدون اتصال به بانک واقعی در CI.
