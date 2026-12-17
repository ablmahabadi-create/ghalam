# کارنگاشت مدیریت (افزایشی)

این فایل فقط افزودنی است؛ هر رکورد با زمان UTC ثبت می‌شود و رکوردهای قبلی پاک نمی‌شوند.

## 2026-12-16T17:40Z — ADM-000 — خط مبنا و محیط ایزوله

- هدف: ثبت نسخه ابزارها، وضعیت مخزن، خطرهای startup و آماده‌سازی محیط ایزوله پیش از هر اجرای نوشتنی.
- بررسی‌ها: `git status/log/remote`، `Program.cs`، `DbInitializer.cs`، `AppDbContextFactory.cs`، `appsettings*.json`، `frontend/AGENTS.md`، `README.md`، `SECURITY.md`، `TASKS.md`، `STATUS.md`، `DOCS/ARCHITECTURE.md`، `DOCS/CONTRIBUTING.md`، `backend/PUBLISHER-EXPORT.md`، workflowها و اسکریپت‌های build/start.
- تغییر: ایجاد `DOCS/admin/ADMIN_MASTER.md`، `TASKS.csv` (ورود نخست از سند همراه)، `BASELINE.md`، `WORKLOG.md`، `HANDOFF.md`، `DECISIONS.md`، `DATABASE.md`، `ACCESS.md`، `API.md`، `RUNBOOK.md`، `FINAL_AUDIT.md`.
- ابزار: نصب .NET SDK `10.0.405` در `/tmp/qalam-tools/dotnet` (exit 0)؛ نصب PostgreSQL `17.12` در `/tmp/qalam-tools/pg`؛ راه‌اندازی `initdb` و `pg_ctl` روی `127.0.0.1:55432` (exit 0).
- دستور پاک‌سازی‌شده از اسرار: هیچ رمزی در فایل یا خروجی ثبت نشد؛ رشته اتصال تست بدون رمز و با `trust` است.
- خروجی واقعی: `psql` در بسته embedded نبود (exit 127)؛ با ابزار موقت Npgsql در `/tmp/qalam-tools/pgtool` بانک `qalam_admin_a00` ساخته شد و `pg_database` فقط `postgres`, `qalam_admin_a00`, `template0`, `template1` را برگرداند.
- ریسک: ابزارهای `/tmp` ماندگار نیستند؛ `dotnet ef` نصب نشده و migration جدید در فازهای بعد به ابزار نیاز دارد.
- گام بعد: ADM-001/002/003.

## 2026-12-16T17:50Z — ADM-001 — حافظه پروژه و اسکریپت گزارش

- هدف: اسکریپت معتبرساز/تولیدکننده `PROGRESS.md`، تست‌های تشخیص خطا و پیوند ریشه.
- تغییر — ایجاد: `scripts/admin-progress.mjs`، `scripts/admin-progress.test.mjs`، `DOCS/admin/PROGRESS.md` (تولیدشده). تغییر — ویرایش: `TASKS.md`، `STATUS.md` (افزودن بخش کوتاه با پیوند نسبی).
- خروجی واقعی:
  - `node --test scripts/admin-progress.test.mjs` → ۱۵ تست، ۱۵ پاس، ۰ شکست (exit 0). پوشش: سطر تکراری، شناسه سند اصلی مفقود، وابستگی نامعتبر، حلقه، VERIFIED بی‌مدرک، فایل مدرک مفقود، فایل ارجاعی مفقود، BLOCKED بی‌علت، وضعیت نامعتبر، حذف NOT_APPLICABLE موجه از مخرج، والد در زیرکار، `--check` کهنه، قطعیت خروجی.
  - `node scripts/admin-progress.mjs --check` → `OK — 0/47 VERIFIED (0٪)` پیش از تکمیل A00.
- گام بعد: ADM-002/003.

## 2026-12-16T18:00Z — ADM-003 — خط مبنای build و تست

- هدف: اجرای واقعی build/تست روی محیط ایزوله و جداسازی شکست قبلی.
- نصب وابستگی فرانت‌اند: `corepack pnpm@10.34.9 install --frozen-lockfile` در `frontend` → موفق (20s، exit 0).
- خروجی واقعی:
  - `dotnet build backend/QalamAkhar.slnx` → موفق، 0 Warning، 0 Error (38.25s، exit 0).
  - `dotnet test backend/QalamAkhar.slnx --no-build` با `ConnectionStrings__Default=Host=127.0.0.1;Port=55432;Database=qalam_admin_a00;Username=postgres` و `ASPNETCORE_ENVIRONMENT=Development` → **108 پاس، 3 شکست، 0 صرف‌نظر، مجموع 111** (exit 1).
  - `npx --no-install tsc --noEmit` در `frontend` → exit 0.
  - `npx --no-install next build` در `frontend` → exit 0 (Next.js 16.5.1).
  - `npm run test:proofreading` → 36/36 پاس؛ `npm run test:print-templates` → 13/13 پاس؛ `npm run test:editor-ui` → 4/4 پاس.
  - تلاش اول برای تست‌های فرانت با `npx --no-install pnpm` ناموفق بود (npm بسته `pnpm@12.29.0` را خواست)؛ با `npm run` اصلاح شد.
- شکست‌ها: هر ۳ در `ConcurrencyPostgresTests.SeedAsync` با خطای `23503` نقض FK `FK_BookDocuments_Users_UserId`؛ علت: نبود رابطه EF برای `Book.OwnerUserId` و درج کتاب پیش از کاربر. کد این جلسه تغییری نکرده → شکست قبلی؛ شناسه `ADM-004` ثبت شد.
- migration: فقط روی بانک ایزوله `qalam_admin_a00` از طریق مسیر تست اجرا شد؛ بانک واقعی بدون تماس.
- commit: انجام نشد (طبق دستور، commit فقط با درخواست کاربر).

## 2026-12-16T18:05Z — ADM-002 — فهرست‌برداری کد و شکاف‌ها

- هدف: فهرست کامل مسیرها، endpointها، DTOها، سرویس‌ها، جدول‌ها، مجوزها، اجزای UI و تست‌ها با شاهد و وضعیت.
- تغییر — ایجاد/ویرایش: `DOCS/admin/API.md`، `DOCS/admin/ACCESS.md`، `DOCS/admin/DATABASE.md`.
- یافته‌های کلیدی: endpointهای منسوخ `/api/documents` هنوز در ۷ فایل فرانت مصرف زنده دارند؛ صفحه مدیریت منو و صفحه‌های کتاب/لاگ/تنظیمات/سلامت غایب‌اند؛ KPI خانه از حساب جاری می‌آید؛ چاپ مدیر در `localStorage` است؛ AuditLog و کنترل خودارتقایی/آخرین مدیر وجود ندارد؛ دکمه اعلان در `admin-shell.tsx` بی‌عمل است؛ `PrintController` فقط `[Authorize]` عمومی دارد.
- گام بعد: بستن A00 و ورود به A01.

## 2026-12-16T17:55Z — بستن A00 و ADM-010

- هدف: ثبت نهایی A00 (ADM-000..003 => VERIFIED، افزودن ADM-004) و تطبیق مدل/snapshot/migrationها روی بانک ایزوله.
- تغییر — ویرایش: `DOCS/admin/TASKS.csv` (۴ ردیف VERIFIED با فایل/آزمون/مدرک، افزودن `ADM-004`)، `DOCS/admin/PROGRESS.md` (بازتولید با اسکریپت)، `TASKS.md` و `STATUS.md` (پیوند کوتاه به گزارش مدیریت)، `DOCS/admin/DATABASE.md`. ایجاد: `DOCS/admin/evidence/ADM-010.md`.
- خروجی واقعی: `node --test scripts/admin-progress.test.mjs` → 15/15 پاس؛ `node scripts/admin-progress.mjs --check` → `OK — 4/48 VERIFIED (8.3٪)` (پس از آن با تأیید ADM-010 `5/48`).
- نصب ابزار: `dotnet tool install --tool-path /tmp/qalam-tools/ef dotnet-ef --version 10.0.15` → موفق.
- خروجی واقعی migration: `dotnet ef migrations has-pending-model-changes` → `No changes have been made to the model since the last migration.` (exit 0)؛ `migrations list --no-connect` → ۱۸ migration؛ `__EFMigrationsHistory` بانک ایزوله → همان ۱۸ ردیف؛ جدول‌ها شامل `OrphanDocumentArchive` (عمدی، حذف فقط در Down).
- خطا/رفع: پس از بازنشانی runner سرور PostgreSQL با pid مرده و socket lock قدیمی متوقف بود؛ با حذف `/tmp/qalam-tools/pgsock/.s.PGSQL.55432*` و `postmaster.pid` دوباره راه‌اندازی شد (exit 0).
- تصمیم: ادعای VERIFIED برای ADM-010 بر پایه شواهد واقعی ثبت شد.
- گام بعد: ADM-011 (طراحی ERD و جدول‌های AuditLog/PrintDefaults/AdminPreference).

## 2026-12-16T20:40Z — A01 — ADM-004، ADM-011..015

- هدف: رفع شکست قبلی هم‌زمانی، طراحی جدول‌های جدید، ساخت ابزار/اسکریپت تکرارپذیر بانک تست، تمرین ارتقا و backup/restore، ایمن‌سازی startup و seed.
- ADM-004: علت دوم (`FK_Chapters_ChapterRevisions_CurrentRevisionId`) کشف شد؛ `ConcurrencyPostgresTests.cs` اصلاح شد (ذخیرهٔ کاربر پیش از کتاب + ساخت `ChapterRevision` واقعی). خروجی: `--filter ConcurrencyPostgresTests` 3/3 pass؛ کل تست‌ها `118 pass, 0 fail, 0 skip` (exit 0).
- ADM-011: بخش‌های ۶ و ۷ `DATABASE.md` (ERD قبل/بعد، فرهنگ داده و ایندکس‌های `AuditLogs`، `PrintDefaultVersions`، `AdminPreferences`، نامزدهای ایندکس گزارش، تقدم چاپ) و DEC-008. migration جدید ساخته نشد.
- ADM-012: پروژهٔ جدید `backend/QalamAkhar.DbTool` (create/migrate/seed/setup/sql) + ارجاع در `QalamAkhar.slnx`؛ `DbInitializer.SeedAsync` جدا شد؛ `scripts/admin-test-db.sh`. خروجی نهایی: `bash scripts/admin-test-db.sh qalam_admin_a04` → OK (counts 1/2/10/7/15/9/18 unchanged after second seed، marker `custom-hash-marker|1|2`). خطای کشف‌شده: اسکریپت اولیه شمارش قبل را پیش از سفارشی‌سازی می‌گرفت و seed جدید مجوز `Custom.Drill` را به Admin هم می‌داد؛ شمارش «قبل» بعد از سفارشی‌سازی و اعطای Admin منتقل شد.
- ADM-013: `scripts/admin-upgrade-drill.sh`؛ ابزار `psql`/`pg_dump`/`pg_restore` از بستهٔ `postgresql-client-17` + `libpq5` در `/tmp/qalam-tools/pgclient` (DEC-009). خروجی: `UPGRADE DRILL OK` (۱۷ بررسی؛ migrations=18، archive rows=1، hash DOCX ثابت).
- ADM-014: `StartupDatabasePolicy` + تغییر `Program.cs`؛ رمز اولیهٔ تولیدشده به فایل یک‌بارمصرف با مجوز 600 (بدون چاپ در لاگ)؛ `AppDbContextFactory` وابسته به `ConnectionStrings__Default`؛ تست‌های `StartupDatabasePolicyTests` (5) و `DbInitializerSeedTests` (2)؛ `RUNBOOK.md` بازنویسی شد.
- ADM-015: `scripts/admin-backup-restore-drill.sh`؛ خروجی: `BACKUP/RESTORE DRILL OK` (backup 0s، restore 1s؛ برابری شمارش/محتوا؛ DOCX و نسخهٔ فصل باز شدند). محدودیت: بدون API زنده/خروجی Word.
- اسناد/حافظه: `TASKS.csv` شش ردیف VERIFIED شد؛ `PROGRESS.md` بازتولید شد (`OK — 11/48 VERIFIED (22.9٪)`)؛ `evidence/ADM-004..015.md`؛ `DECISIONS.md` (DEC-005..009)؛ `HANDOFF.md` و `DATABASE.md` بخش ۸ به‌روز شد.
- بررسی‌ها: `node scripts/admin-progress.mjs --check` → OK؛ `node --test scripts/admin-progress.test.mjs` → ۱۵/۱۵ pass؛ `dotnet build` → 0 warning/0 error.
- commit: انجام نشد (طبق دستور).
- گام بعد: A02 (ADM-020..023) — حذف وابستگی زندهٔ `/api/documents` و جریان فصل‌محور ویرایشگر.


## 2026-12-16 — A02 — ADM-020..023

- هدف: حذف وابستگی زندهٔ `/api/documents`، اتصال ویرایشگر به Books/Chapters، جریان فصل‌محور با کنترل هم‌زمانی، پیشنهاد با revision فصل و آزمون مرورگر با API واقعی.
- ADM-020: ویرایشگر/دیالوگ نسخه‌ها/پنل پیشنهاد/کشو به API فصل منتقل شدند؛ `chapter-view.ts` ایجاد شد؛ `documents.ts`، `ai-tab.tsx`، `insights-tab.tsx`، `doc-card.tsx`، `use-document-creation.ts` حذف شدند؛ `openBookChunkEditor` حذف شد؛ تب‌های AI/سرقت (بدون سرویس) حذف شدند.
- ADM-021: ذخیره و بازگردانی با `expectedRevisionId` و تعارض ۴۰۹؛ مقایسه/جایگزینی با نسخهٔ سرور؛ ثبت موقعیت و بازبینی فصل؛ تست‌های Playwright به قرارداد فصل و کوکی `qa_session` به‌روز شدند.
- ADM-022: `ChapterAnalysisDto.CurrentRevisionId` اضافه شد؛ `AnalyzeAsync` نسخهٔ فعلی را برمی‌گرداند؛ ۵ تست جدید `ChapterServiceTests` (۸/۸ پاس)؛ بررسی کهنگی پیشنهاد سرور و پیام روشن در UI؛ `chapter-view.test.ts` (۸/۸ در `test:editor-ui`).
- ADM-023: محیط ایزوله `qalam_admin_a02` + API روی 5000 + Next build روی 3000؛ Playwright Chromium در `/tmp` با کتابخانه‌ها/`fonts.conf`؛ `chaptered_book.py`؛ `real-book-api.spec.ts` و `real-book-ownership.spec.ts` بازنویسی و `book-safety.spec.ts` اصلاح شد؛ `backup-restore-ci.sh` به مسیر فصل به‌روز شد.
- خطا/رفع: (۱) `real-book-api` تست ۲ در خروجی Word ۴۰۹ می‌گرفت چون `HtmlText.FromPlainText` یک `<p>` با `\n\n` خام می‌سازد و TipTap آن را به فاصله تبدیل می‌کرد؛ `chapterHtmlToEditorHtml` اضافه شد و تست واحد گرفت. (۲) ورود دوم در تست با ۴۲۹ محدودکنندهٔ تلاش ورود روبه‌رو شد؛ تست اکنون از همان نشست اول استفاده می‌کند. (۳) `pkill -f` الگوی نام خود فرمان را می‌کشت (خروج ۱-)؛ از pid/الگوی امن استفاده شد.
- خروجی واقعی: `dotnet test` → 123/123؛ `tsc --noEmit` exit 0؛ `next build` موفق؛ `test:proofreading` 36/36؛ `test:print-templates` 13/13؛ `test:editor-ui` 8/8؛ Playwright: `book-safety` 7 + `real-book-api` 2 + `real-book-ownership` 1 = **10 passed** (50.3s).
- اسناد: `evidence/ADM-020..023.md`؛ `TASKS.csv` چهار ردیف VERIFIED؛ `PROGRESS.md` بازتولید شد؛ `API.md`، `HANDOFF.md`، `DECISIONS.md` (DEC-010..012) به‌روز شدند.
- اجرانشده: `password-change.spec.ts` (نیازمند مدیر تازه با MustChangePassword) و `real-book-archive-safety.spec.ts` (نیازمند fixture حجیم واقعی) در این پاس اجرا نشدند.
- commit: انجام نشد (طبق دستور).
- گام بعد: A03 (ADM-030..034).


## 2026-12-16 — A03 آغاز — ADM-030 و انتشار روی main

- commit `355a10b` («Complete admin phases A00-A02…») روی `main` قرار گرفت و به `origin/main` push شد (`3785695..355a10b`).
- ADM-030 VERIFIED: ماتریس هدف مجوزها در `ACCESS.md` بخش ۵ و `evidence/ADM-030.md`.
- گام بعد: ADM-031 (اعمال کنترل‌ها، خودارتقایی/آخرین مدیر، seed مجوزهای جدید).


## 2026-12-16 — ADM-031 پیاده و تست شد

- مجوزهای جدید (۱۵ کلید) در Permissions/PermissionSeed؛ Admin گرفت، Member نگرفت (qalam_admin_a031: Admin 15/25، Member 0/5).
- AdminService: منع خودارتقایی (تغییر نقش/وضعیت خود، اعطای مجوز نداشته)، محافظت آخرین مدیر مؤثر در چهار عملیات، منع حذف نقش دارای کاربر؛ اجرای تغییرات حساس در تراکنش با pg_advisory_xact_lock.
- تست‌ها: ۱۰ تست جدید AdminServiceTests، تست seed، تست هم‌زمانی واقعی PostgreSQL روی پایگاه موقت؛ کل مجموعه 135/135 pass.
- مستندات: ACCESS.md بخش ۶، evidence/ADM-031.md، TASKS.csv (ADM-031 VERIFIED)، PROGRESS.md بازتولید شد.
- گام بعد: ADM-032 (بازبینی JWT/RefreshToken/کوکی و ابطال نشست).


## 2026-12-17 — ADM-032 پیاده و تست شد

- ابطال نشست: claim `sid` (شناسه ردیف RefreshToken) در JWT؛ `OnTokenValidated` اعتبار نشست، فعال بودن کاربر و تازه‌سازی نقش/مجوز از DB را بررسی می‌کند. تغییر رمز و غیرفعال‌سازی همه نشست‌ها را باطل می‌کند؛ خروج فقط نشست جاری را.
- BFF: بررسی Origin/Referer برای همه درخواست‌های تغییردهنده (proxy و auth routes) با ۴۰۳؛ کوکی‌ها از قبل `HttpOnly` و `SameSite=Strict` بودند. صفحه تغییر رمز پس از موفقیت خروج و ورود مجدد می‌کند؛ e2e/admin-session و AdminUsersIntegrationTests پس از تغییر رمز اولیه دوباره وارد می‌شوند.
- تست‌ها: ۴ تست جدید AuthServiceTests، تست sid در JwtTokenServiceTests، ۴ تست یکپارچه SessionRevocationIntegrationTests، ۹ تست CSRF فرانت‌اند؛ کل بک‌اند 143/143 pass؛ tsc exit 0؛ next build موفق.
- مستندات: ACCESS.md بخش ۷، API.md، DATABASE.md، evidence/ADM-032.md، TASKS.csv (ADM-032 VERIFIED)، PROGRESS.md بازتولید شد.
- گام بعد: ADM-033 (جدول AuditLog با migration و ثبت اتمیک رویدادها).


## 2026-12-17 — ADM-033 پیاده و تست شد

- جدول AuditLogs با migration `20261217040950_AddAuditLogs` و پنج ایندکس طراحی‌شده ساخته شد؛ روی پایگاه ایزوله qalam_admin_a032 اعمال و بررسی شد.
- AuditLogService + RequestContext؛ ثبت اتمیک Success در همان تراکنش تغییرات مدیریتی (fail-closed)؛ ثبت Denied/Failed برای رد دسترسی/شکست‌ها و میان‌افزار ۴۰۳؛ رویداد ورود و تغییر رمز؛ بدون رمز/توکن/متن حساس.
- تست‌ها: ۳ AuditLogServiceTests، ۴ تست جدید AdminServiceTests، ۲ تست جدید AuthServiceTests، ۲ AuditLogIntegrationTests و تست fail-closed واقعی PostgreSQL؛ کل بک‌اند 155/155 pass.
- مستندات: evidence/ADM-033.md، ACCESS.md بخش ۸، TASKS.csv (ADM-033 VERIFIED)، PROGRESS.md بازتولید شد.
- گام بعد: ADM-034 (endpoint فقط‌خواندنی لاگ، فیلتر/صفحه‌بندی/خروجی محدود و صفحه مدیریت لاگ).

## 2026-12-17 — ADM-034

- **شناسه**: ADM-034
- **هدف**: رابط فقط خواندنی لاگ حسابرسی با فیلتر/صفحه‌بندی سمت سرور، خروجی CSV محدود با مجوز مستقل و ثبت خود دریافت.
- **تغییرات**: AuditController (GET /api/admin/audit، GET /api/admin/audit/export)، AuditQueryService، DTOs، ثبت IAuditQueryService، صفحهٔ /admin/audit، آیتم منو، تست‌های یکپارچه.
- **تست**: dotnet build 0/0؛ dotnet test 158/158؛ tsc exit 0؛ next build OK.
- **commit**: (pending)

## 2026-12-17 — ADM-040

- **شناسه**: ADM-040
- **هدف**: توسعهٔ پوستهٔ `/admin` با سایدبار مجوزمحور، breadcrumb، جست‌وجوی صفحات مجاز، منوی موبایل، تم و تغییر بین پنل سایت/مدیریت.
- **تغییرات**: `frontend/src/lib/admin-nav.ts`، `admin-breadcrumb.tsx`، `admin-page-search.tsx`، به‌روزرسانی `admin-shell.tsx`، `ACCESS.md` بخش ۱۰، `evidence/ADM-040.md`.
- **تست**: tsc --noEmit exit 0؛ next build OK.
- **commit**: (pending)

## 2026-12-17 — ADM-041

- **شناسه**: ADM-041
- **هدف**: جدول مشترک مدیریت با جست‌وجوی تأخیردار، فیلتر، ترتیب پایدار با کلید دوم، صفحه‌بندی سرور، کنترل ستون‌ها، جزئیات و عملیات گروهی مجاز و حفظ وضعیت غیرحساس در URL.
- **تغییرات**: `frontend/src/lib/admin/table-query.ts`، `table-query.test.ts`، `frontend/src/hooks/use-table-url-state.ts`، `frontend/src/components/admin/data-table.tsx`، بازنویسی `frontend/src/features/audit/audit-management.tsx` برای استفاده از DataTable، اسکریپت `test:admin-table` در package.json.
- **تست**: `npm run test:admin-table` 12/12 پاس؛ `tsc --noEmit` exit 0؛ `next build` OK.
- **commit**: (pending)

## 2026-12-17 — ADM-042

- **شناسه**: ADM-042
- **هدف**: فرم مشترک با اعتبارسنجی سرور/کلاینت، خطای فیلد، هشدار خروج، جلوگیری از دوباره‌ارسال، تأیید حساس، مدیریت خطای شبکه/409.
- **تغییرات**: `form-validation.ts`، `shared-form.tsx`، بازنویسی `CreateUserModal` در user-management.
- **تست**: `npm run test:admin-form` 11/11 پاس؛ tsc exit 0؛ next build OK.
- **commit**: (pending)

## 2026-12-17 — ADM-043

- **شناسه**: ADM-043
- **هدف**: نرمال‌ساز جست‌وجو (ی/ي، ک/ك، نیم‌فاصله، ارقام) فقط در کوئری؛ نمایش شمسی تهران از UTC.
- **تغییرات**: `text-normalize.ts`، `jalali.ts`، ادغام در DataTable/useTableUrlState/audit.
- **تست**: `npm run test:admin-text` 7/7 پاس؛ tsc exit 0؛ next build OK.
- **commit**: (pending)

## 2026-12-17 — ADM-044

- **شناسه**: ADM-044
- **هدف**: ترجیحات اختصاصی مدیر در جدول AdminPreferences با کلید کاربر؛ backend + migration + UI ماندگاری ستون‌ها.
- **تغییرات**: موجودیت/پیکربندی/migration/service/controller/DI؛ frontend preferences helpers و ادغام در DataTable.
- **تست**: dotnet test 158/158 پاس؛ migration OK؛ tsc exit 0؛ next build OK.
- **commit**: (pending)

## 2026-12-17 — ADM-050

- هدف: تکمیل فهرست/جزئیات کاربران، ایجاد، ویرایش، وضعیت، نقش‌ها، خلاصهٔ کتاب‌های مجاز، یکتایی و حفظ مالکیت در غیرفعال‌سازی.
- تغییرات: backend GET/PUT /api/admin/users/{id} و GET /api/admin/users/{id}/books؛ UpdateUserRequest + validator؛ AuditOperations.UserUpdate؛ frontend UserDetail از endpoint جزئیات + نمایش کتاب‌ها.
- تست: dotnet build 0/0؛ dotnet test AdminServiceTests 36/36؛ tsc exit 0؛ next build OK.
- commit: (pending)

## 2026-12-17 — ADM-051

- هدف: نقش‌ها و ماتریس مجوزها با گروه‌بندی، جست‌وجو، پیش‌نمایش تأثیر، محدودیت نقش سیستمی.
- تغییرات: frontend RoleDialog جست‌وجوی مجوز + پیش‌نمایش تأثیر + غیرفعال‌سازی ویرایش نقش سیستمی.
- تست: tsc exit 0; next build OK.

## 2026-12-17 — ADM-052

- هدف: مدیریت منوها متصل به MenusController.
- تغییرات: frontend /admin/menus CRUD + درخت مسطح.
- تست: tsc exit 0; next build OK.

## 2026-12-17 — ADM-053

- هدف: حساب و امنیت مدیر، نشست‌ها، تغییر رمز.
- تغییرات: backend sessions endpoints; frontend /admin/account sessions + revoke.
- تست: dotnet build 0/0; tsc exit 0; next build OK.

## 2026-12-17 — ADM-060

- هدف: فهرست سمت سرور کتاب‌ها (فراداده).
- تغییرات: GET /api/admin/books + AdminBookListItemDto + service.
- تست: dotnet build 0/0.

## 2026-12-17 — ADM-061

- هدف: صفحهٔ جزئیات کتاب مدیریتی.
- تغییرات: backend detail endpoint + frontend /admin/books/[id] + docs.
- تست: dotnet build 0/0; tsc exit 0; next build OK.

## 2026-12-17 — ADM-062

- هدف: تفکیک دسترسی فراداده از محتوا.
- تغییرات: بدون تغییر کد (پیش‌فرض منع از طریق مالکیت).
- تست: dotnet build 0/0.

## 2026-12-17 — ADM-063

- هدف: تلاش مجدد پردازش.
- تغییرات: endpoint retry + frontend button.
- تست: dotnet build 0/0; tsc exit 0; next build OK.

## 2026-12-17 — ADM-064

- هدف: سطل زبالهٔ کتاب.
- تغییرات: soft delete/restore endpoints + UI.
- تست: dotnet build 0/0; tsc exit 0; next build OK.

## 2026-12-17 — ADM-065

- هدف: گزارش سلامت کتاب.
- تغییرات: endpoint health + UI.
- تست: dotnet build 0/0; tsc exit 0; next build OK.

## 2026-12-17 — ADM-070..073

- هدف: پیش‌فرض چاپ نسخه‌دار، اتصال پنل، شیوه‌نامه، سلامت سرویس.
- تغییرات: entity+migration+service+controller+frontend panel/server health.
- تست: dotnet build 0/0; tsc exit 0; next build OK.

## 2026-12-17 — ADM-093/094

- هدف: RUNBOOK و FINAL_AUDIT.
- تغییرات: docs.

## 2026-12-17 — ADM-081/083/090-092

- هدف: روند داشبورد، شاخص عملکرد، نصب تمیز، تست یکپارچه و Playwright.
- تغییرات: trend endpoint/UI; setup clean DB; dotnet test 158 passed; Playwright API passed, browser blocked by missing libglib.
