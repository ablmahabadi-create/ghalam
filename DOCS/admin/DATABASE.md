# پایگاه داده — وضعیت مبنا و طراحی (A00/A01)

آخرین به‌روزرسانی (UTC): 2026-12-16

این فایل واقعیت کشف‌شده (بخش‌های ۱ تا ۵) و طراحی افزایشی فاز A01 (بخش‌های ۶ تا ۱۰) را ثبت می‌کند.

## ۱. محیط پایگاه داده ایزوله (تست)

| مورد | مقدار |
| --- | --- |
| موتور | PostgreSQL 17.12 (باینری embedded، `/tmp/qalam-tools/pg`) |
| آدرس | `127.0.0.1:55432` |
| احراز هویت | trust loopback، بدون رمز |
| بانک‌های ساخته‌شده در این جلسه | `qalam_admin_a00`, `qalam_admin_a01`, `qalam_admin_a02`, `qalam_admin_a01_old`, `qalam_admin_a01_backup_src`, `qalam_admin_a01_restore` |
| بانک واقعی | لمس نشد |

ابزار کلاینت PostgreSQL (psql/pg_dump/pg_restore/createdb) در بستهٔ embedded نبود و برای تمرین‌های ADM-013/015 از بستهٔ `postgresql-client-17` (Ubuntu 24.04، استخراج‌شده در `/tmp/qalam-tools/pgclient-deb` و wrapper در `/tmp/qalam-tools/pgclient/bin`) استفاده شد. این ابزارها هم در `/tmp` هستند و ماندگار نیستند.

## ۲. migrationهای موجود در مخزن (به ترتیب نام)

| # | نام | Designer دارد؟ |
| --- | --- | --- |
| 1 | `20261204064253_InitialCreate` | بله |
| 2 | `20261204081802_AddMenuManagement` | بله |
| 3 | `20261204161436_AddDocuments` | بله |
| 4 | `20261204185810_SplitAdminAndSitePanels` | بله |
| 5 | `20261204212939_AddBookProcessing` | بله |
| 6 | `20261206144604_AddBookSoftDelete` | بله |
| 7 | `20261206181910_AttachBookChunksToEditor` | بله |
| 8 | `20261208163000_AddBookChunkReviewProgress` | **خیر** (دستی) |
| 9 | `20261209010000_AddBookStyleGuide` | **خیر** (دستی) |
| 10 | `20261210010000_AddContentRevision` | **خیر** (دستی) |
| 11 | `20261211113612_ForceInitialAdminPasswordChange` | بله |
| 12 | `20261211121518_BookOnlyModel` | بله |
| 13 | `20261211121622_LinkSuggestionsToChapterRevision` | بله |
| 14 | `20261212090000_AddEditorPosition` | **خیر** (دستی) |
| 15 | `20261212100000_BackfillMissingChapters` | **خیر** (دستی) |
| 16 | `20261212110000_ImportChapterHistory` | **خیر** (دستی) |
| 17 | `20261212120000_ReconcileUneditedChapters` | **خیر** (دستی) |
| 18 | `20261212130000_RemoveDocumentInfrastructure` | بله |

نکته: `RemoveDocumentInfrastructure` داده‌های سند مستقل را در `OrphanDocumentArchive` نگه می‌دارد، جدول‌های سند و آرشیو را حذف می‌کند و **بازگشت‌پذیر نیست** → خطر بالا (ADM-013).

## ۳. اجرای خط مبنای migration روی بانک ایزوله (نتیجه ADM-010)

- `dotnet ef migrations has-pending-model-changes` (با startup `QalamAkhar.Api`) → `No changes have been made to the model since the last migration.`
- `dotnet ef migrations list --no-connect` و `SELECT "MigrationId" FROM "__EFMigrationsHistory"` روی بانک ایزوله هر دو همان ۱۸ migration را نشان دادند؛ ۷ migration دستی بدون Designer هم توسط EF کشف شدند.
- جدول‌های ساخته‌شده: `Books`, `ChapterRevisions`, `Chapters`, `MenuItems`, `OrphanDocumentArchive`, `Permissions`, `RefreshTokens`, `RoleMenuItems`, `RolePermissions`, `Roles`, `Suggestions`, `UserRoles`, `Users`, `__EFMigrationsHistory`.
- شمارش پس از seed: `Users=1`, `Roles=2`, `Permissions=9`, `MenuItems=7`, `Books=0`, `Chapters=0`.
- `OrphanDocumentArchive` در `Up` ساخته و پر می‌شود و فقط در `Down` حذف می‌شود؛ باقی‌ماندن آن در بانک عمدی است و entity مدل ندارد.
- جزئیات در `evidence/ADM-010.md`.

## ۴. شکاف‌های جدول‌ها (پیش از A01)

| نیاز | جدول فعلی | وضعیت |
| --- | --- | --- |
| AuditLog رویدادهای مدیریتی/حساس | ندارد | غایب → طراحی در ADM-011؛ پیاده‌سازی در ADM-033 |
| تنظیمات چاپ سراسری نسخه‌دار | ندارد | غایب → طراحی در ADM-011؛ پیاده‌سازی در ADM-070 |
| ترجیحات اختصاصی مدیر | ندارد | غایب → طراحی در ADM-011؛ پیاده‌سازی در ADM-044 |
| ایندکس گزارش/داشبورد | ندارد | غایب → نامزدهای ADM-083 |
| نشست/RefreshToken | `RefreshTokens` | موجود → ADM-032/053 |

## ۵. تناقض شناسایی‌شده

- در snapshot/migration نام constraint `FK_BookDocuments_Users_UserId` باقی مانده (`Books.OwnerUserId → Users.Id` با `ON DELETE CASCADE`)، اما `BookConfigurations.cs` رابطهٔ EF برای `OwnerUserId` تعریف نمی‌کند؛ نتیجه آن درج کتاب پیش از کاربر و شکست ۳ تست `ConcurrencyPostgresTests` بود → ADM-004.
- در ADM-004 además مشخص شد `Chapters.CurrentRevisionId` کلید خارجی به `ChapterRevisions` دارد و تست‌ها برای آن مقدار تصادفی ناموجود می‌ساختند (`FK_Chapters_ChapterRevisions_CurrentRevisionId`). هر دو در `SeedAsync`/تست اصلاح شد (ذخیرهٔ صریح کاربر پیش از کتاب، و ساخت `ChapterRevision` واقعی برای هر توکن بازبینی).
- کلید پیکربندی `DocumentMigration:ArchiveOrphanDocuments` در `appsettings.json` هیچ مصرف‌کنندهٔ کدی ندارد (بازماندهٔ migration حذف سند).

---

## ۶. طراحی ADM-011 — ERD

### قبل (مدل فعلی، پس از migration 18)

```mermaid
erDiagram
    Users ||--o{ Books : "OwnerUserId (FK DB, بدون رابطه EF)"
    Books ||--o{ Chapters : BookId
    Chapters ||--o{ ChapterRevisions : ChapterId
    Chapters ||--o| ChapterRevisions : CurrentRevisionId
    Chapters ||--o{ Suggestions : ChapterId
    ChapterRevisions ||--o{ Suggestions : RevisionId
    Users ||--o{ UserRoles : UserId
    Roles ||--o{ UserRoles : RoleId
    Roles ||--o{ RolePermissions : RoleId
    Permissions ||--o{ RolePermissions : PermissionId
    Roles ||--o{ RoleMenuItems : RoleId
    MenuItems ||--o{ RoleMenuItems : MenuItemId
    Users ||--o{ RefreshTokens : UserId
```

### بعد (هدف A01..A08؛ سه جدول جدید با علامت planned)

```mermaid
erDiagram
    Users ||--o{ Books : OwnerUserId
    Books ||--o{ Chapters : BookId
    Chapters ||--o{ ChapterRevisions : ChapterId
    Chapters ||--o{ Suggestions : ChapterId
    Users ||--o{ UserRoles : UserId
    Roles ||--o{ UserRoles : RoleId
    Roles ||--o{ RolePermissions : RoleId
    Permissions ||--o{ RolePermissions : PermissionId
    Roles ||--o{ RoleMenuItems : RoleId
    MenuItems ||--o{ RoleMenuItems : MenuItemId
    Users ||--o{ RefreshTokens : UserId
    Users ||--o{ AuditLogs : "ActorUserId (planned, SET NULL)"
    Users ||--o{ PrintDefaultVersions : "CreatedByUserId (planned, SET NULL)"
    Users ||--|| AdminPreferences : "UserId (planned, CASCADE)"
```

اصول طراحی:

- هیچ مدل موجود تکثیر نمی‌شود: کتاب/فصل/نسخه/پیشنهاد/نشست همان جدول‌های فعلی می‌مانند؛ `RefreshTokens` برای نشست‌ها کافی است و جدول نشست دوم ساخته نمی‌شود.
- همه زمان‌ها `timestamptz` و UTC هستند (نمایش شمسی تهران فقط در UI، ADM-043).
- شناسه‌ها `uuid` با `gen_random_uuid()`/تولید برنامه؛ حذف‌ها با `ON DELETE` صریح و بدون cascade ناخواسته روی داده حسابرسی.

## ۷. فرهنگ داده جدول‌های جدید (ADM-011)

### ۷.۱ `AuditLogs` — رویدادهای مدیریتی و حساس (پیاده‌سازی: ADM-033/034)

| ستون | نوع | Null | پیش‌فرض | توضیح |
| --- | --- | --- | --- | --- |
| `Id` | uuid | خیر | `gen_random_uuid()` | PK |
| `OccurredAtUtc` | timestamptz | خیر | `now()` | زمان وقوع به UTC |
| `ActorUserId` | uuid | بله | — | FK → `Users(Id)` `ON DELETE SET NULL`؛ در ۴۰۱ ناشناس تهی است |
| `ActorUsername` | varchar(100) | خیر | `''` | عکس لحظه‌ای نام کاربر تا پس از حذف حساب هم رویداد خوانا بماند |
| `ActorRole` | varchar(64) | بله | — | نقش مؤثر لحظهٔ عمل (عکس لحظه‌ای) |
| `Operation` | varchar(80) | خیر | — | نام پایدار عملیات، مثل `Users.RoleAssign`, `PrintDefaults.Update` |
| `TargetType` | varchar(60) | خیر | — | نوع هدف، مثل `User`, `Role`, `Book`, `PrintDefaults` |
| `TargetId` | varchar(100) | بله | — | شناسه هدف (uuid یا کلید متنی) |
| `Outcome` | varchar(16) | خیر | — | `Success` / `Denied` / `Failed` (رشته ذخیره می‌شود) |
| `Reason` | varchar(300) | بله | — | دلیل مجاز/خطای کوتاه؛ هرگز متن آزاد حاوی داده حساس نباشد |
| `CorrelationId` | varchar(64) | بله | — | شناسه همبستگی درخواست (`TraceIdentifier`/هدر همبستگی مجاز) |
| `MetadataJson` | jsonb | بله | — | فقط تغییر فیلدهای مجاز (نام فیلد، مقدار قدیم/جدید غیرحساس، شناسه‌ها) |

ایندکس‌ها (همه بر اساس الگوهای کوئری صفحهٔ لاگ در ADM-034):

| نام | ستون‌ها | دلیل |
| --- | --- | --- |
| `IX_AuditLogs_OccurredAtUtc` | `OccurredAtUtc DESC` | فهرست پیش‌فرض و بازهٔ زمانی |
| `IX_AuditLogs_ActorUserId_OccurredAtUtc` | `ActorUserId, OccurredAtUtc DESC` | فیلتر عامل |
| `IX_AuditLogs_TargetType_TargetId_OccurredAtUtc` | `TargetType, TargetId, OccurredAtUtc DESC` | تاریخچهٔ یک هدف |
| `IX_AuditLogs_Operation_OccurredAtUtc` | `Operation, OccurredAtUtc DESC` | فیلتر عملیات |
| `IX_AuditLogs_CorrelationId` | `CorrelationId` (جزئی: `WHERE "CorrelationId" IS NOT NULL`) | ردیابی یک درخواست |

قواعد ثبت و حفاظت:

- عملیات حساس (تغییر نقش/مجوز/وضعیت کاربر، حذف نقش، تغییر تنظیمات چاپ، حذف نرم/بازیابی کتاب، دریافت خروجی) رویداد `Success` را **در همان تراکنش** با تغییر داده می‌نویسد؛ اگر درج رویداد شکست بخورد کل تراکنش برمی‌گردد (fail-closed).
- ۴۰۱/۴۰۳/شکست اعتبارسنجی در ذخیره‌سازی جداگانه و مستقل با `Outcome=Denied/Failed` ثبت می‌شوند و هرگز `Success` کاذب نمی‌سازند؛ شکست ثبت لاگ نباید پاسخ اصلی را به موفقیت تبدیل کند.
- ممنوعیت داده حساس (تست‌شونده در ADM-034): متن/HTML کتاب، محتوای فایل، رمز، hash رمز، token، refresh token، cookie، کلید، body خام درخواست یا پاسخ، رشته اتصال.
- فقط خواندنی از طریق API؛ بدون endpoint ویرایش/حذف؛ سیاست نگهداری و حداقل‌سازی در ADM-034 تعیین می‌شود. تغییر/حذف مستقیم رکوردهای حسابرسی توسط کد برنامه مجاز نیست.

### ۷.۲ `PrintDefaultVersions` — پیش‌فرض چاپ سراسری نسخه‌دار (پیاده‌سازی: ADM-070/071)

| ستون | نوع | Null | پیش‌فرض | توضیح |
| --- | --- | --- | --- | --- |
| `Id` | uuid | خیر | `gen_random_uuid()` | PK |
| `Scope` | varchar(40) | خیر | `'Global'` | دامنهٔ تنظیم؛ در A07 فقط `Global` |
| `Version` | integer | خیر | — | شمارهٔ نسخهٔ افزایشی در هر Scope (از ۱) |
| `SettingsJson` | jsonb | خیر | — | فقط فیلدهای مجاز DTO اعتبارسنجی‌شدهٔ چاپ |
| `CreatedAtUtc` | timestamptz | خیر | `now()` | زمان ایجاد نسخه |
| `CreatedByUserId` | uuid | بله | — | FK → `Users(Id)` `ON DELETE SET NULL` |
| `BasedOnVersionId` | uuid | بله | — | FK → خود جدول `ON DELETE SET NULL`؛ نسخهٔ مبنای تغییر یا بازگشت |
| `ChangeNote` | varchar(300) | بله | — | یادداشت کوتاه تغییر |
| `IsReset` | boolean | خیر | `false` | آیا این نسخه حاصل «بازنشانی به پیش‌فرض داخلی» است |

- کلید یکتا: `(Scope, Version)`؛ ایندکس `(Scope, Version DESC)` برای یافتن سریع نسخهٔ جاری.
- «نسخهٔ جاری» = بزرگ‌ترین `Version` در Scope. تغییر/بازگشت با `expectedVersion` انجام می‌شود؛ نوشتن هم‌زمان با نسخهٔ قدیمی ۴۰۹ می‌گیرد (یکتایی `(Scope, Version)` + بررسی نسخهٔ جاری در همان تراکنش).
- «بازگشت به نسخهٔ قدیمی» نسخهٔ جدیدی با همان `SettingsJson` می‌سازد (تاریخچه هرگز بازنویسی/حذف نمی‌شود). «بازنشانی» هم نسخهٔ جدید با مقادیر پیش‌فرض داخلی و `IsReset=true` است.
- **تقدم تنظیمات چاپ** (مستند و در ADM-071 در UI/خروجی اعمال می‌شود):
  1. تنظیم صریح همان کتاب (در صورت وجود؛ پیاده‌سازی در ADM-070/071) یا انتخاب صریح کاربر در همان ویرایش.
  2. پیش‌فرض سراسری نسخه‌دار سامانه (این جدول، `Scope='Global'`، آخرین `Version`).
  3. مقدار داخلی پیش‌فرض در کد.
- **جدایی از شیوه‌نامهٔ کتاب**: `Books.StyleGuideJson` و `Books.StyleGuideRevision` (ADM-072) دادهٔ اختصاصی هر کتاب‌اند و تغییر پیش‌فرض سراسری چاپ هرگز آن‌ها را بازنویسی نمی‌کند. به همین دلیل پیش‌فرض چاپ در `Books` تکرار نمی‌شود و جدول نسخه‌دار مستقل است.
- انتقال `localStorage` فعلی (`qalam-admin-print-defaults`) فقط با پیش‌نمایش و تأیید صریح و به‌صورت یک نسخهٔ جدید انجام می‌شود؛ نه انتشار خودکار و نه مهاجرت بی‌صدا (ADM-071).

### ۷.۳ `AdminPreferences` — ترجیحات اختصاصی مدیر (پیاده‌سازی: ADM-044)

| ستون | نوع | Null | پیش‌فرض | توضیح |
| --- | --- | --- | --- | --- |
| `UserId` | uuid | خیر | — | PK و FK → `Users(Id)` `ON DELETE CASCADE` (یک ردیف برای هر حساب) |
| `PreferencesJson` | jsonb | خیر | `'{}'` | فقط کلیدهای مجاز: ستون‌های نمایش‌داده‌شده، چیدمان داشبورد، فیلترهای ذخیره‌شدهٔ مجاز |
| `UpdatedAtUtc` | timestamptz | خیر | `now()` | زمان آخرین تغییر |

- هر حساب فقط ردیف خودش را می‌خواند/می‌نویسد (شناسه از نشست، نه از ورودی)؛ نشت بین حساب‌ها ممکن نیست.
- محتوای JSON هرگز منبع مجوز نیست؛ هر فیلتر/ستون هنگام استفاده دوباره با مجوز و دامنهٔ کاربر سنجیده می‌شود.
- بازنشانی فقط همین ردیف ترجیحات شخصی را پاک/خالی می‌کند و به تنظیمات سراسری (چاپ، نقش‌ها، منوها) دست نمی‌زند.

### ۷.۴ ایندکس‌های گزارش و داشبورد (نامزدهای ADM-083)

در ADM-011 هیچ ایندکس حدسی ساخته نمی‌شود. پس از پیاده‌سازی کوئری‌های واقعی A06/A08، با `EXPLAIN (ANALYZE, BUFFERS)` روی مجموعه دادهٔ آزمایشی الگوهای زیر بررسی و فقط در صورت نیاز با migration اضافه می‌شوند:

| الگوی کوئری (کارت/گزارش) | ایندکس نامزد |
| --- | --- |
| کتاب‌ها برحسب وضعیت، بدون حذف‌شده | `Books (IsDeleted, Status, CreatedAtUtc)` |
| روند ایجاد کتاب در بازهٔ UTC | `Books (CreatedAtUtc)` |
| کتاب‌های یک مالک | `Books (OwnerUserId, IsDeleted, CreatedAtUtc)` (فعلی: `(OwnerUserId, Status)`) |
| فصل‌های در پردازش/ناموفق | `Chapters (ProcessingStatus, BookId)`؛ فعلی `(BookId, Index)` یکتا |
| نسخه‌های یک فصل به ترتیب زمان | `ChapterRevisions (ChapterId, CreatedAt DESC)` (موجود: `(ChapterId, CreatedAt)` صعودی) |
| پیشنهادهای باز یک فصل | `Suggestions (ChapterId, Status)` |
| نشست‌های فعال کاربر | `RefreshTokens (UserId, ExpiresAt)` — نتیجه ADM-032: اعتبارسنجی هر درخواست از کلید اصلی `Id` استفاده می‌کند و migration لازم نبود؛ ایندکس `(UserId, ExpiresAt)` برای فهرست نشست‌ها در ADM-053 ارزیابی می‌شود |

## ۸. اجرای واقعی A01 روی بانک ایزوله

| مورد | نتیجه |
| --- | --- |
| ADM-012 — `scripts/admin-test-db.sh qalam_admin_a04` (اجرای تازه) | `setup` + migration واقعی (۱۸ ردیف) + seed اولیه (`Users=1 Roles=2 Permissions=9 MenuItems=7 RolePermissions=13 RoleMenuItems=9`)؛ سپس تغییر hash رمز مدیر و افزودن مجوز سفارشی `Custom.Drill` و اعطای آن به Member/Admin (`Permissions=10 RolePermissions=15`)؛ اجرای دوم `seed` → همهٔ شمارش‌ها و `custom-hash-marker|1|2` بدون تغییر؛ `OK` (exit 0)؛ جزئیات `evidence/ADM-012.md` |
| ADM-013 — `scripts/admin-upgrade-drill.sh qalam_admin_a01_old` | ساخت بانک در وضعیت ۱۷ migration، درج کاربر/کتاب/چانک/فصل دست‌خورده/نسخه/پیشنهاد/سند مستقل با ۲ نسخه و پیشنهاد/فایل DOCX؛ ارتقا به ۱۸ migration؛ همهٔ ۱۷ بررسی (شمارش، پیوندها، متن، backfill نگاشت، برابری payload آرشیو، حذف جدول‌های قدیم، hash فایل) موفق؛ `UPGRADE DRILL OK` (exit 0) |
| ADM-015 — `scripts/admin-backup-restore-drill.sh` | `pg_dump -Fc` از `qalam_admin_a01_backup_src` (۱۸ migration + seed + کتاب نمونه و DOCX)؛ `pg_restore` در `qalam_admin_a01_restore`؛ برابری شمارش‌ها و محتوای فصل/نسخه؛ بازیابی فایل از نسخهٔ پشتیبان و بازشدن DOCX (zip + `word/document.xml`) و نسخهٔ فصل؛ backup ۰ ثانیه، restore ۱ ثانیه؛ محدودیت: بدون API زنده/خروجی Word |

## ADM-061 — شمارنده‌های کتاب

- `TotalChunks`: تعداد کل فصل‌های/بخش‌های شناسایی‌شده در پردازش اولیه.
- `ProcessedChunks`: تعداد فصل‌های پردازش‌شده تا کنون.
- این دو شمارنده ممکن است موقتاً متفاوت باشند (پردازش ناقص یا شکست)؛ اختلاف به معنای دادهٔ گم‌شده نیست.
- صفحهٔ `/admin/books/[id]` فقط شمارنده‌ها و وضعیت‌ها را نشان می‌دهد، نه متن فصل.
