# خط مبنا و محیط اجرا — A00

آخرین به‌روزرسانی (UTC): 2026-12-16

## ۱. وضعیت مخزن

| مورد | مقدار |
| --- | --- |
| پوشه کاری | `/workspace/chats/444e45405d9522e80cde2f0f` |
| Git | worktree متصل به `/workspace/repo.git/worktrees/444e45405d9522e80cde2f0f` |
| شاخه | `freebuff/444e45405d9522e80cde2f0f` |
| آخرین commit پایه | `3785695` — `intial` — 2026-12-16T20:30:28+03:30 |
| Remote | `origin` → `https://github.com/almahabadi-create/ghalam.git` (fetch/push انجام نشد) |
| تغییرات محلی مالک | هیچ تغییر ردیابی‌شده‌ای پیش از شروع وجود نداشت (`git status` پاک بود) |
| `.gitattributes`/قرارداد commit | Conventional Commits در `commitlint.config.mjs` و `.husky/commit-msg`؛ این جلسه commit انجام نداد |

## ۲. ابزارها و دسترسی محیط

| ابزار | وضعیت در شروع | اقدام این جلسه |
| --- | --- | --- |
| Node.js | `v24.22.1` موجود | — |
| npm / npx / corepack | موجود؛ `pnpm` سراسری نصب نبود | نصب وابستگی‌ها با `corepack pnpm@10.34.9 install --frozen-lockfile` (موفق، 20s) |
| .NET SDK | **نصب نبود** | نصب SDK `10.0.405` با `dotnet-install.sh --channel 10.0` در `/tmp/qalam-tools/dotnet` (خارج از مخزن؛ با بازنشانی ماشین از بین می‌رود) |
| PostgreSQL | **نصب نبود** | باینری‌های PostgreSQL `17.12` (از `io.zonky.test.postgres:embedded-postgres-binaries-linux-amd64:17.12.0`) در `/tmp/qalam-tools/pg` |
| Docker | موجود نبود | استفاده نشد |
| psql/pg_dump/createdb | در بسته بالا موجود نبود (فقط initdb، pg_ctl، postgres) | برای SQL از ابزار موقت Npgsql در `/tmp/qalam-tools/pgtool` استفاده شد |
| sudo/root | مسدود (`no new privileges`) | همه‌چیز در فضای کاربر و `/tmp` نصب شد |
| شبکه | npm registry و repo1.maven.org در دسترس | — |

## ۳. خطرهای startup (قبل از هر اجرا خوانده شد)

1. `backend/QalamAkhar.Api/Program.cs` در پایان همیشه `DbInitializer.InitializeAsync()` را اجرا می‌کند؛ حتی فقط بالا آوردن API باعث `MigrateAsync` (شامل `20261212130000_RemoveDocumentInfrastructure`) روی بانک مقصد می‌شود.
2. `DbInitializer.cs` قبل از seed مهاجرت می‌کند، مجوز/منو/نقش/کاربر مدیر می‌سازد و اگر `AdminSeed__Password` نباشد، رمز اولیه تصادفی را با `LogWarning` در لاگ **پایدار** چاپ می‌کند.
3. `appsettings.json` رشته اتصال پیش‌فرض `Host=localhost;Port=5432;Database=qalamakhar;Username=postgres;Password=postgres` دارد.
4. `Persistence/DesignTime/AppDbContextFactory.cs` رشته اتصال `localhost:5432/qalamakhar` را hard-code کرده است؛ `dotnet ef database update` بدون override می‌تواند به بانک اصلی همان ماشین وصل شود.
5. `DbInitializer.SeedAdminRoleAsync` همه مجوزهای موجود را به نقش `Admin` می‌دهد و `SeedMenusAsync` هر منوی غایب از `MenuSeed` را برمی‌گرداند؛ منوی `/docs/versions` را حذف می‌کند.
6. تست‌های `Integration/*` از `WebApplicationFactory<Program>` استفاده می‌کنند و برنامه واقعی را اجرا می‌کنند؛ بدون `ConnectionStrings__Default` به بانک پیش‌فرض 5432 می‌روند. `ConcurrencyPostgresTests` فقط با متغیر `ConnectionStrings__Default` فعال می‌شود.
7. در این محیط هیچ سروری روی پورت 5432 گوش نمی‌دهد؛ با این حال هیچ فرمانی بدون تنظیم صریح رشته اتصال اجرا نشد.

## ۴. برنامه ایزوله‌سازی اجراشده

| مورد | مقدار |
| --- | --- |
| سرور PostgreSQL ایزوله | `127.0.0.1:55432` (پورت غیرپیش‌فرض؛ 5432 خالی است) |
| Data dir / socket | `/tmp/qalam-tools/pgdata` و `/tmp/qalam-tools/pgsock` |
| احراز هویت | `trust` روی loopback، کاربر `postgres`، رمز واقعی وجود ندارد |
| بانک اختصاصی این اجرا | `qalam_admin_a00` |
| رشته اتصال تست | `Host=127.0.0.1;Port=55432;Database=qalam_admin_a00;Username=postgres` (رمز ندارد) |
| تأیید ایزوله بودن | `SELECT datname FROM pg_database` فقط `postgres`، `qalam_admin_a00`، `template0`، `template1` را نشان داد |
| بانک واقعی | هیچ اتصال، نوشتن، migration یا reset روی هیچ بانک دیگری انجام نشد |

**هیچ‌کدام از اجراهای این جلسه به بانک اصلی کاربر وصل نشد.** سرور ایزوله در `/tmp` است و با پایان sandbox از بین می‌رود.

## ۵. خط مبنای build و تست (اجرای واقعی امروز)

| بررسی | دستور | نتیجه |
| --- | --- | --- |
| بک‌اند build | `dotnet build backend/QalamAkhar.slnx` | **موفق** — 0 Warning، 0 Error (38.25s) |
| بک‌اند test | `dotnet test backend/QalamAkhar.slnx --no-build` با `ConnectionStrings__Default` ایزوله | **۱۰۸ پاس، ۳ شکست، ۰ صرف‌نظر، مجموع ۱۱۱** (16s) |
| فرانت typecheck | `npx --no-install tsc --noEmit` در `frontend` | **موفق** (exit 0) |
| فرانت build | `npx --no-install next build` در `frontend` | **موفق** (exit 0) |
| proofreading | `npm run test:proofreading` | **۳۶ از ۳۶ پاس** |
| print templates | `npm run test:print-templates` | **۱۳ از ۱۳ پاس** |
| editor UI | `npm run test:editor-ui` | **۴ از ۴ پاس** |
| admin memory | `node --test scripts/admin-progress.test.mjs` | **۱۵ از ۱۵ پاس** |
| admin report | `node scripts/admin-progress.mjs --check` | **موفق** |
| e2e / Playwright | اجرا نشد | نیازمند API زنده و Chromium؛ به ADM-023/ADM-092 موکول شد |

### ۳ شکست بک‌اند (قبلی یا رگرسیون؟)

هر ۳ شکست در `backend/QalamAkhar.Tests/Integration/ConcurrencyPostgresTests.cs` و در `SeedAsync` رخ می‌دهند:

- `Revision_RejectsStaleWriteAfterContentReturnsToOriginal`
- `ConcurrentStyleGuides_SecondWriterCannotOverwriteFirst`
- `ConcurrentWrites_SecondWriterCannotOverwriteFirst`

خطا: `23503: insert or update on table "Books" violates foreign key constraint "FK_BookDocuments_Users_UserId"`.

علت: در `SeedAsync` کاربر و کتاب در یک `SaveChangesAsync` اضافه می‌شوند، اما `Book.OwnerUserId` در `BookConfigurations.cs` رابطهٔ EF ندارد (فقط ایندکس دارد)؛ EF ترتیب درج را نمی‌داند و کتاب را قبل از کاربر درج می‌کند. این کد در این جلسه تغییری نکرده است، پس **شکست قبلی** است، نه رگرسیون این جلسه. در `STATUS.md` پیشین ۳ تست skipped و ۱۰۸ پاس ثبت شده بود؛ با فعال‌شدن اتصال PostgreSQL همان ۳ تست شکست می‌خورند. شناسه پیگیری: **ADM-004**.

## ۶. اختلاف STATUS/TASKS با کد واقعی

| مورد در STATUS.md | واقعیت کد امروز | پیگیری |
| --- | --- | --- |
| «آزمون‌های بک‌اند ۱۰۸ پاس، ۳ نامعلوم، ۰ شکست» | با اتصال ایزوله: ۱۰۸ پاس، ۳ **شکست** در `ConcurrencyPostgresTests` | ADM-004 |
| «فرانت‌اند هنوز به `/api/documents/*` وابسته است» | تأیید شد: `books.ts:openBookChunkEditor`، `documents.ts`، `editor/[id]`، `versions-dialog`، `ai-tab`، `insights-tab`، `use-document-creation` | ADM-020..023 |
| «`DocumentsController` حذف شده» | تأیید شد؛ کنترلرهای موجود: Auth، Books، Chapters، Menus، Permissions، Print، Roles، Users | ADM-020 |
| «docs/legacy حذف شد» | در `frontend/src/app` مسیر legacy وجود ندارد | ADM-020 |
| TASKS.md فازها تا ۷ | pane مدیریتی (A00..A09) در `DOCS/admin` جدا پیگیری می‌شود؛ شماره فازهای نقشه راه تصاحب نشد | ADM-001 |
| `STATUS.md` «آزمون پایه ثبت نشده» در بخش بالا | بخش‌های پایین‌تر نتایج متفاوت و قدیمی دارند | ADM-003 |

## ۷. ریسک‌ها و وابستگی‌های فازها

| فاز | وابستگی | ریسک اصلی |
| --- | --- | --- |
| A00 | — | نصب ابزارها در `/tmp` ماندگار نیست؛ اجرای دوباره روی ماشین تازه به نصب مجدد نیاز دارد |
| A01 | ADM-010..015 | migrationهای دستی (بدون Designer) و `RemoveDocumentInfrastructure`؛ هر اجرای اشتباه روی بانک واقعی داده را حذف می‌کند |
| A02 | ADM-020..023 | ویرایشگر فعلی در زمان اجرا ۴۰۴ می‌گیرد؛ باید قبل از هر تغییر UI مسیر فصل‌محور تست شود |
| A03 | ADM-030..034 | نبود AuditLog و نبود محافظت از آخرین مدیر/خودارتقایی؛ تغییر مجوزها باید با seed و UI هم‌زمان باشد |
| A04 | ADM-040..044 | سایدبار فعلی از `ADMIN_SIDEBAR` ثابت می‌خواند نه منوی بانک؛ نرمال‌سازی جست‌وجو و تاریخ شمسی وجود ندارد |
| A05 | ADM-050..053 | صفحه مدیریت منو وجود ندارد؛ UI فعلی از `AdminService` استفاده می‌کند |
| A06 | ADM-060..065 | هیچ endpoint مدیریتی کتاب وجود ندارد؛ دسترسی مدیر به آثار دیگران تعریف نشده |
| A07 | ADM-070..073 | تنظیمات چاپ فقط در `localStorage` است و سرور ندارد |
| A08 | ADM-080..083 | KPI خانه از داده حساب جاری می‌آید نه آمار سامانه |
| A09 | ADM-090..094 | اجرای کامل Playwright و CI وابسته به Chromium/مرورگر و API زنده است |
