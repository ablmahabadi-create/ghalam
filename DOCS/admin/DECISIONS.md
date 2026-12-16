# تصمیم‌های ثبت‌شده

## DEC-001 — جداسازی محیط اجرا (2026-12-16، A00)

- تصمیم: هیچ فرمانی روی بانک پیش‌فرض `localhost:5432/qalamakhar` اجرا نشود. همه تست‌ها و اجراها فقط با سرور PostgreSQL اختصاصی در `/tmp/qalam-tools/pg` روی `127.0.0.1:55432` و بانک `qalam_admin_a00` انجام شد.
- دلیل: `Program.cs` و `DesignTime/AppDbContextFactory.cs` در startup/design-time مهاجرت واقعی (از جمله migration حذف‌کننده) اجرا می‌کنند.
- نتیجه: محیط ایزوله اثبات‌شده (فقط ۴ بانک سیستمی/اختصاصی در `pg_database`)؛ بانک واقعی صفر تماس.

## DEC-002 — ابزارهای موقت در `/tmp` (2026-12-16، A00)

- تصمیم: .NET SDK 10.0.405 و PostgreSQL 17.12 در `/tmp/qalam-tools` نصب شدند، نه در مخزن.
- دلیل: محدودیت نداشتن root و تمیز ماندن مخزن.
- ریسک: با بازنشانی ماشین از بین می‌روند؛ در HANDOFF دستور نصب مجدد ثبت شد.

## DEC-003 — CSV و گزارش (2026-12-16، ADM-001)

- تصمیم: `DOCS/admin/TASKS.csv` منبع واحد وضعیت است و `DOCS/admin/PROGRESS.md` فقط با `node scripts/admin-progress.mjs` تولید می‌شود؛ `--check` در صورت ناهمگامی یا هر خطای اعتبارسنجی خروجی ۱ می‌دهد.
- قرارداد زیرکار: هر ردیف تازه که شرح آن با «زیرکار ADM-xxx» آغاز شود فرزند آن والد حساب می‌شود و والد در شمارش درصد دوباره شمرده نمی‌شود.

## DEC-004 — شناسه پیگیری شکست خط مبنا (2026-12-16، ADM-003)

- تصمیم: ۳ شکست `ConcurrencyPostgresTests` به‌عنوان شکست قبلی ثبت شد و شناسه `ADM-004` گرفت؛ در A00 اصلاح نشد تا خط مبنا و رگرسیون جدا بماند.

## DEC-005 — اصلاح ADM-004 با ذخیرهٔ صریح کاربر/نسخه در تست (2026-12-16، ADM-004)

- تصمیم: در `ConcurrencyPostgresTests.SeedAsync` کاربر پیش از کتاب ذخیره می‌شود و برای هر مقدار `CurrentRevisionId` یک `ChapterRevision` واقعی ساخته می‌شود. رابطهٔ EF برای `Book.OwnerUserId` در این ردیف اضافه نشد تا snapshot/مدل و zنجیرهٔ migration بدون migration جدید دست‌نخورده بماند.
- دلیل: جدول `Books` کلید خارجی `FK_BookDocuments_Users_UserId` دارد ولی config رابطهٔ EF ندارد؛ همچنین `Chapters.CurrentRevisionId` کلید خارجی به `ChapterRevisions` دارد. افزودن رابطهٔ EF به مدل، تغییر مدل و migration جدید (خارج از دامنهٔ ADM-004) می‌خواست.
- پیگیری: در ADM-011 رابطهٔ `Book.OwnerUserId` در ERD ثبت شد؛ هر migration آینده (ADM-033/070) می‌تواند رابطهٔ EF را هم‌راستا کند. تست‌ها اکنون ۱۱۸ از ۱۱۸ پاس‌اند.

## DEC-006 — ابزار عملیاتی DbTool و اسکریپت بانک تست (2026-12-16، ADM-012)

- تصمیم: یک کنسول سبک `backend/QalamAkhar.DbTool` با فرمان‌های `create|migrate|seed|setup|sql` و اسکریپت `scripts/admin-test-db.sh` ساخته شد. migration همیشه با زنجیرهٔ واقعی EF انجام می‌شود؛ `EnsureCreated` استفاده نمی‌شود. `seed` فراخوانی `DbInitializer.SeedAsync` (idempotent، بدون migration) است.
- ایمنی: اتصال صریح (`--connection` یا `ConnectionStrings__Default`) اجباری است؛ بانک‌های سیستمی رد می‌شوند؛ هر فرمان نوشتنی `--yes` یا `QALAM_DB_CONFIRM=1` می‌خواهد؛ اسکریپت فقط نام `qalam_admin_*`، میزبان loopback و پورت غیر 5432 را می‌پذیرد. `AdminSeed__ResetPassword=false` اجباری است.
- دلیل: در محیط فعلی `psql`/`createdb` در PATH نبود و `dotnet ef database update` به factory وابسته است؛ ابزار واحد هم برای تمرین‌ها و هم مسیر مهاجرت کنترل‌شدهٔ ADM-014 قابل استفاده است.

## DEC-007 — سیاست startup، رمز اولیه و factory زمان طراحی (2026-12-16، ADM-014)

- تصمیم: `StartupDatabasePolicy` مقدار `Database:RunMigrationsOnStartup` را می‌خواند؛ اگر تنظیم نشده باشد فقط در `Development` مقدار true دارد و در `Production`/`Staging` مقدار false است. برای اجرای صریح در تولید باید `Database__RunMigrationsOnStartup=true` تنظیم شود یا از DbTool استفاده شود.
- تصمیم: رمز اولیهٔ تولیدشدهٔ مدیر دیگر در لاگ چاپ نمی‌شود؛ در فایل یک‌بارمصرف `App_Data/initial-admin-password.txt` (یا `AdminSeed:InitialPasswordFile`) با مجوز 600 روی Unix نوشته می‌شود و فقط مسیر آن در لاگ می‌آید. `MustChangePassword=true` و مسیرهای مجاز پیش از تغییر رمز همان `me`/`change-password`/`logout` می‌مانند.
- تصمیم: `AppDbContextFactory` دیگر `localhost:5432/qalamakhar` را hard-code نمی‌کند؛ از `ConnectionStrings__Default` استفاده می‌کند و در نبود آن به یک بانک غیرموجود اشاره می‌کند تا فرمان متصل به بانک بی‌درنگ شکست بخورد.

## DEC-008 — طراحی جدول‌های جدید و ایندکس‌ها (2026-12-16، ADM-011)

- تصمیم: سه جدول جدید `AuditLogs`، `PrintDefaultVersions` و `AdminPreferences` با ستون‌ها/کلیدها/ایندکس‌های مستند در `DATABASE.md` طراحی شدند؛ `RefreshTokens` برای نشست‌ها دوباره استفاده می‌شود و جدول تکراری ساخته نمی‌شود. ایندکس‌های گزارش فقط پس از اندازه‌گیری واقعی در ADM-083 اضافه می‌شوند.
- تصمیم: تقدم تنظیمات چاپ: انتخاب صریح کتاب/کاربر > پیش‌فرض سراسری نسخه‌دار (`Scope='Global'`) > پیش‌فرض داخلی کد. `Books.StyleGuideJson` از پیش‌فرض چاپ جدا می‌ماند و هرگز با تنظیم سراسری بازنویسی نمی‌شود.
- دلیل: جلوگیری از تکثیر مدل موجود، حفظ تاریخچهٔ تغییرناپذیر، جلوگیری از نشت ترجیحات بین حساب‌ها و fail-closed بودن ثبت حسابرسی حساس.

## DEC-009 — ابزار کلاینت PostgreSQL در `/tmp` (2026-12-16، ADM-013/015)

- تصمیم: برای تمرین‌های ارتقا و backup/restore، بستهٔ `postgresql-client-17` و `libpq5` (Ubuntu 24.04) از `apt.postgresql.org` دانلود و در `/tmp/qalam-tools/pgclient-deb` استخراج شد و wrapperها در `/tmp/qalam-tools/pgclient/bin` قرار گرفتند.
- دلیل: بستهٔ embedded فقط `initdb`, `pg_ctl`, `postgres` دارد و `psql`/`pg_dump`/`pg_restore` ندارد.
- ریسک: این ابزارها هم بین نشست‌ها ماندگار نیستند؛ اسکریپت‌های تمرین وجود `psql`/`pg_dump`/`pg_restore` در PATH را بررسی و با پیام روشن متوقف می‌شوند.


## DEC-010 — ویرایشگر فقط‌کتاب و حذف تب‌های بدون سرویس (2026-12-16، ADM-020/022)

- تصمیم: ویرایشگر سند مستقل حذف و همهٔ عملیات به Books/Chapters API نگاشت شد؛ `lib/api/documents.ts`، `use-document-creation.ts`، `ai-tab.tsx`، `insights-tab.tsx` و `doc-card.tsx` حذف شدند. چون هیچ endpoint/سرویسی برای بازنویسی LLM یا بررسی سرقت/AI در بک‌اند وجود ندارد، تب‌های آن‌ها بدون جایگزین حذف شدند تا دکمهٔ بی‌عمل نماند.
- نتیجه: هیچ مصرف‌کنندهٔ زنده‌ای به `/api/documents/*` ارجاع نمی‌دهد؛ تنها ارجاع اجرایی، تست منفی ۴۰۴ در `real-book-api.spec.ts` است.

## DEC-011 — کهنگی پیشنهاد و پیشنهاد محلی (2026-12-16، ADM-022)

- تصمیم: پیشنهاد سرور با `revisionId` و `source='server'` نگاشت می‌شود و فقط وقتی `revisionId` با `currentRevisionId` فصل برابر نباشد کهنه است؛ پذیرش کهنه/۴۰۹ متن ویرایشگر را به آخرین متن تأییدشده برمی‌گرداند. پیشنهادهای محلی ویراستار مرورگر فقط در مرورگر اعمال/رد می‌شوند و هیچ تصمیم یا رخداد سرور ثبت نمی‌کنند؛ «اعمال همه» فقط پیشنهادهای محلی را اعمال می‌کند.
- دلیل: تشخیص کهنگی سمت سرور قطعی است و تصمیم محلی نباید پیشنهاد سرور را دور بزند.

## DEC-012 — تبدیل خط جدید خام فصل به پاراگراف واقعی (2026-12-16، ADM-023)

- تصمیم: در `chapterHtmlToEditorHtml`، شکل واردشدهٔ `HtmlText.FromPlainText` (یک `<p>` با `\n\n` میان بندها) به `<p>`های واقعی و `<br>` برای خط تکی تبدیل می‌شود.
- دلیل: TipTap خط جدید خام را به فاصله تبدیل می‌کرد، فصل چندبندی به یک بند فشرده می‌شد و `DocxBookExporter` با «تعداد پاراگراف‌ها تغییر کرده» ۴۰۹ می‌داد. با تبدیل به پاراگراف واقعی، نگاشت خروجی Word و شمارش پاراگراف‌ها حفظ می‌شود.
