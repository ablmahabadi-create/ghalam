# قرارداد API و اجزای موجود — ADM-002

آخرین به‌روزرسانی (UTC): 2026-12-16

این فایل فهرست واقعی endpointها، DTOها، سرویس‌ها، جدول‌ها، مجوزها، صفحه‌ها، اجزای UI و تست‌های مرتبط با مأموریت مدیریت است. منبع: بازبینی مستقیم فایل‌ها در commit `3785695`.

## ۱. کنترلرها و endpointها

قرارداد پاسخ: `IApiResponse<T>` = `{ success, data, message, errors? }` (`Application/Common/Models/ApiResponse.cs`). شماره‌گذاری enum به‌صورت رشته‌ای است (`JsonStringEnumConverter` در `Program.cs`). خطاهای دامنه با `ExceptionHandlingMiddleware` به پاسخ استاندارد تبدیل می‌شوند.

### AuthController — `[Route("api/auth")]` — بدون مجوز کلاس

| متد | مسیر | احراز/مجوز | نیاز | وضعیت |
| --- | --- | --- | --- | --- |
| POST | `/login` | AllowAnonymous | ورود با نام کاربری/ایمیل | موجود |
| POST | `/refresh` | AllowAnonymous | چرخش RefreshToken | موجود |
| POST | `/logout` | Authorize | باطل‌کردن نشست جاری (`sid`)؛ توکن دسترسی همان نشست هم فوراً ۴۰۱ می‌شود | موجود (ADM-032) |
| GET | `/me` | Authorize | `UserDto` جاری شامل نقش/مجوز/منوهای سایت و مدیریت | موجود |
| POST | `/change-password` | Authorize | تغییر رمز و رفع `MustChangePassword`؛ همه نشست‌های فعال باطل می‌شوند و ورود مجدد لازم است | موجود (ADM-032) |
| — | بازیابی رمز/ثبت‌نام | — | STATUS ادعای ثبت‌نام/فراموشی رمز دارد ولی endpoint در `AuthController` نیست | **متناقض**؛ UI `/signup` و `/forgot-password` وجود دارد → نیاز به بررسی در A03 (شناسه جدید در صورت تأیید) |

### UsersController — `[Route("api/admin/users")]` — `[HasPermission(Users.Manage)]`

| متد | مسیر | عمل | وضعیت |
| --- | --- | --- | --- |
| GET | `/` | فهرست همه کاربران با نقش/مجوز/منو | موجود؛ بدون صفحه‌بندی سمت سرور |
| POST | `/` | ایجاد کاربر (`CreateUserRequest`) | موجود |
| PUT | `/{id}/status` | فعال/غیرفعال (`UpdateUserStatusRequest`) | موجود؛ بدون محافظت از آخرین مدیر |
| PUT | `/{id}/roles` | جایگزینی نقش‌ها (`ReplaceUserRolesRequest`) | موجود؛ بدون محافظت خودارتقایی/آخرین مدیر؛ بدون endpoint ویرایش ایمیل/نام |
| — | حذف/ویرایش پروفایل/خلاصه کتاب‌ها/بازنشانی رمز | — | **غایب** (ADM-050، ADM-053) |

### RolesController — `[Route("api/admin/roles")]` — `[HasPermission(Roles.Manage)]`

| متد | مسیر | عمل | وضعیت |
| --- | --- | --- | --- |
| GET | `/` | فهرست نقش‌ها با کلید مجوز و MenuIds | موجود |
| POST | `/` | ایجاد نقش | موجود |
| PUT | `/{id}` | ویرایش نام/توضیح | موجود |
| DELETE | `/{id}` | حذف نقش غیرسیستمی | موجود؛ بدون منع نقش در حال استفاده (ADM-051) |
| PUT | `/{id}/permissions` | جایگزینی مجوزها | موجود؛ نقش سیستمی منع می‌شود |
| PUT | `/{id}/menus` | جایگزینی منوها — مجوز اضافی `Menus.Manage` | موجود |

### PermissionsController — `[Route("api/admin/permissions")]` — `[HasPermission(Roles.Manage)]`

| متد | مسیر | عمل | وضعیت |
| --- | --- | --- | --- |
| GET | `/` | فهرست مجوزها | موجود؛ فقط‌خواندنی |

### MenusController — `[Route("api/admin/menus")]` — `[HasPermission(Menus.Manage)]`

| متد | مسیر | عمل | وضعیت |
| --- | --- | --- | --- |
| GET | `/` | درخت منوها با نقش‌های هر منو | موجود |
| POST | `/` | ایجاد منو | موجود |
| PUT | `/{id}` | ویرایش منو (کنترل چرخه و ناحیه والد) | موجود |
| DELETE | `/{id}` | حذف منو (منع داشتن فرزند) | موجود |
| — | صفحه مدیریت منو در UI | — | **غایب** (ADM-052) |

### BooksController — `[Route("api/books")]` — `[HasPermission(Site.Access)]`

| متد | مسیر | عمل | وضعیت |
| --- | --- | --- | --- |
| POST | `/upload` | بارگذاری DOCX (سقف `BookUploadLimits.MaxBytes`) | موجود |
| GET | `/?trash=` | فهرست کتاب‌های کاربر جاری | موجود؛ فقط مالک |
| DELETE | `/{id}?permanent=` | حذف نرم/دائمی | موجود؛ مالک |
| POST | `/{id}/restore` | بازیابی از سطل زباله | موجود |
| GET | `/{id}/status` | وضعیت پردازش/پیشرفت/نقطه ادامه | موجود |
| GET/PUT | `/{id}/style-guide` | شیوه‌نامه با `expectedRevision` | موجود |
| GET | `/{id}/chunks` | چانک‌ها | موجود (مسیر قدیمی، برای ADM-020) |
| PUT | `/{id}/progress` | پیشرفت | موجود |
| PUT | `/{id}/position` | نقطه ادامه | موجود |
| GET | `/resume` | آخرین نقطه ادامه | موجود |
| GET | `/{id}/export?bodyFont=&headingFont=` | خروجی DOCX | موجود |
| — | endpointهای مدیریتی فهرست/جزئیات/سلامت/تلاش مجدد/سطل زباله مدیریتی | — | **غایب** (ADM-060..065) |

### ChaptersController — `[Route("api/books/{bookId}/chapters")]` — `[HasPermission(Site.Access)]`

| متد | مسیر | عمل | وضعیت |
| --- | --- | --- | --- |
| GET | `/` | فهرست فصل‌ها | موجود |
| GET | `/{chapterId}` | جزئیات فصل | موجود |
| PUT | `/{chapterId}` | ذخیره با `expectedRevisionId` | موجود |
| GET | `/{chapterId}/revisions` | تاریخچه نسخه‌ها | موجود |
| POST | `/{chapterId}/revisions/{revisionId}/restore` | بازیابی نسخه با کنترل تعارض | موجود |
| POST | `/{chapterId}/analyze` | تحلیل فصل | موجود |
| POST | `/{chapterId}/suggestions/{suggestionId}/accept` | قبول پیشنهاد با `expectedRevisionId` | موجود |
| POST | `/{chapterId}/suggestions/{suggestionId}/dismiss` | رد پیشنهاد | موجود |

### PrintController — `[Route("api/print")]`

| متد | مسیر | احراز/مجوز | وضعیت |
| --- | --- | --- | --- |
| POST | `/pdf` | `[Authorize]` فقط (بدون مجوز خاص) | موجود؛ ورودی HTML خام و محدودیت اندازه ندارد → ریسک (به ADM-070/071 متصل شود) |

### AuditController — `[Route("api/admin/audit")]`

- `GET /api/admin/audit` — `[HasPermission(Audit.View)]` — فیلتر operation/outcome/actorUsername/actorUserId/targetType/targetId/correlationId/fromUtc/toUtc + صفحه‌بندی سمت سرور (بیشینهٔ ۱۰۰).
- `GET /api/admin/audit/export` — `[HasPermission(Audit.Export)]` — CSV محدود (بیشینهٔ ۱۰۰۰۰ ردیف) با محافظت فرمول و ثبت رویداد `Audit.Export`.
- هیچ endpoint ویرایش/حذف برای AuditLogs وجود ندارد (حفاظت در برابر دستکاری).

### کنترلرهای غایب

- `DocumentsController` حذف شده است؛ مسیرهای `/api/documents/*` در backend وجود ندارند.
- هیچ endpoint تنظیمات سراسری/چاپ، آمار داشبورد، سلامت سرویس، گزارش CSV، منو/ترجیحات مدیر وجود ندارد → ADM-073، ADM-080..082، ADM-070.

## ۲. سرویس‌ها و DTOها

| مورد | مسیر | نکته |
| --- | --- | --- |
| `IAdminService` / `AdminService` | `backend/QalamAkhar.Application/Features/Admin/Services/` | پیاده‌سازی کاربر/نقش/مجوز؛ بدون ثبت رویداد و بدون محافظت از آخرین مدیر |
| `AdminDtos` | `.../Admin/DTOs/AdminDtos.cs` | `PermissionDto`, `RoleDto`, `CreateRoleRequest`, `UpdateRoleRequest`, `ReplaceRolePermissionsRequest`, `CreateUserRequest`, `UpdateUserStatusRequest`, `ReplaceUserRolesRequest`, `RoleDtoMapper` |
| `AdminValidators` | `.../Admin/Validators/AdminValidators.cs` | FluentValidation؛ یکتایی/وجود نقش در سرویس بررسی می‌شود |
| `IMenuService` / `MenuService` / `MenuTreeBuilder` | `.../Menus/Services/` | کنترل چرخه، ناحیه والد، منع تغییر نقش سیستمی |
| `MenuDtos` / `MenuValidators` | `.../Menus/DTOs/`، `.../Menus/Validators/` | اعتبارسنجی مسیر با `/` و طول |
| `AuthService` / `AuthDtos` | `.../Auth/` | کاربر جاری با گراف نقش/مجوز/منو |
| `BookService` / `ChapterService` | `.../Books/Services/` | چرخه کتاب/فصل؛ `BookService` مالک‌محور |
| `PermissionSeed` / `MenuSeed` | `backend/QalamAkhar.Infrastructure/Persistence/Seeding/` | منوهای پیش‌فرض شامل `/docs` و `/docs/trash` (سایت) و `/admin*` (مدیریت) |
| `DbInitializer` | `.../Seeding/DbInitializer.cs` | `MigrateAsync` + seed در هر startup |

## ۳. جدول‌های پایگاه داده (از entity/configuration و snapshot)

`Users`, `Roles`, `Permissions`, `UserRoles`, `RolePermissions`, `MenuItems`, `RoleMenuItems`, `RefreshTokens`, `Books`, `Chapters`, `ChapterRevisions`, `Suggestions` و جدول تاریخچه EF؛ `OrphanDocumentArchive` فقط داخل migration `20261212130000_RemoveDocumentInfrastructure` ساخته و در همان migration حذف می‌شود (مدل فعلی ندارد). جدول AuditLog/تنظیمات چاپ/ترجیحات مدیر وجود ندارد.

## ۴. کلیدهای مجوز موجود (`Domain/Constants/Permissions.cs` و `PermissionSeed`)

| کلید | گروه | مصرف |
| --- | --- | --- |
| `Site.Access` | Content | هدف کلاس `Books`/`Chapters`، منوهای سایت، نقش Member |
| `Desks.View` | Content | seed نقش Member؛ بدون endpoint |
| `Library.View` | Content | seed نقش Member؛ بدون endpoint |
| `Review.View` | Content | seed نقش Member؛ بدون endpoint |
| `Rules.Manage` | Content | بدون استفاده در endpoint |
| `Users.Manage` | Administration | `UsersController` |
| `Roles.Manage` | Administration | `RolesController`، `PermissionsController` |
| `Menus.Manage` | Administration | `MenusController` و `RolesController.ReplaceMenus` |
| `Admin.Access` | Administration | لایه `/admin` در فرانت و منوی داشبورد؛ در `UserDto.AdminMenus` همسایه |

نکته: نمایش منو (بانک `MenuItems` + `RoleMenuItems`) با مجوز (`PermissionAuthorizationHandler`) جدا است؛ سایدبار `/admin` فعلاً از `ADMIN_SIDEBAR` ثابت در فرانت می‌خواند نه از `user.adminMenus` → شکاف ADM-040/ADM-052.

## ۵. مسیرها و صفحه‌های فرانت‌اند

### پنل مدیریت — `frontend/src/app/(admin)/`

| مسیر | فایل | وضعیت |
| --- | --- | --- |
| `/admin` | `admin/page.tsx` | موجود؛ KPI از حساب جاری (`user.roles/permissions/adminMenus`) نه آمار سامانه (ADM-080) |
| `/admin/users` | `admin/users/page.tsx` → `features/users/user-management.tsx` | موجود؛ بدون صفحه‌بندی سرور؛ ارزیابی جزئیات در A05 |
| `/admin/users/[id]` | `admin/users/[id]/page.tsx` → `user-detail.tsx` | موجود |
| `/admin/roles` | `admin/roles/page.tsx` → `features/roles/role-management.tsx` | موجود |
| `/admin/permissions` | `admin/permissions/page.tsx` → `features/permissions/permission-management.tsx` | موجود؛ فقط فهرست |
| `/admin/account` | `admin/account/page.tsx` | موجود؛ شامل `AdminPrintDefaultsPanel` با localStorage (ADM-070/071) |
| `/admin/menus` | — | **غایب** (ADM-052) |
| `/admin/books*` | — | **غایب** (ADM-060..065) |
| `/admin/audit` | `admin/audit/page.tsx` → `features/audit/audit-management.tsx` | موجود؛ فیلتر/صفحه‌بندی سمت سرور و خروجی CSV (ADM-034) |
| `/admin/settings` | — | **غایب** (ADM-070) |
| `/admin/health` | — | **غایب** (ADM-073) |

لایه محافظ: `app/(admin)/layout.tsx` با `RequirePermission(Admin.Access)` و `AdminShell` (`components/layout/admin-shell.tsx`) + `AdminSidebar` (`components/layout/admin-sidebar.tsx`، منوی ثابت `config/menu.ts:ADMIN_SIDEBAR`). دکمه اعلان‌ها (`Bell`) در نوار بالا **بی‌عمل** است → باید حذف یا در ADM-040/042 واقعی شود.

### پنل سایت — `frontend/src/app/(workspace)` و `(editor)` و `(auth)`

| مسیر | فایل | نکته |
| --- | --- | --- |
| `/login`, `/signup`, `/forgot-password` | `(auth)/*` | مطابق `AuthController`؛ ثبت‌نام/بازیابی رمز در backend یافت نشد → متناقض |
| `/library`, `/library/account`, `/library/trash` | `(workspace)/library/*` | از `lib/api/books` استفاده می‌کند |
| `/books`, `/books/[id]` | `(workspace)/books/*` | کتاب‌محور |
| `/editor/[id]` | `(editor)/editor/[id]/page.tsx` | متصل به Books/Chapters API (ADM-020/021)؛ فقط کتاب؛ پیوند نامعتبر/غیرمالک پیام روشن می‌گیرد |
| `/editor/[id]` (ویرایشگر) | `components/editor/{document-editor,suggestion-panel,versions-dialog,editor-topbar,editor-drawer}.tsx` | ذخیره با `expectedRevisionId` و تعارض ۴۰۹؛ تاریخچهٔ نسخهٔ فصل؛ تب‌های AI/insights حذف شدند (ADM-022) |
| `/editor/[id]` (کمکی) | `lib/editor/chapter-view.ts` | نگاشت DTO فصل/پیشنهاد به شکل ویرایشگر + `chapterHtmlToEditorHtml` برای حفظ پاراگراف‌های شکل واردشدهٔ سرور |
| `/settings/password` | `app/settings/password/page.tsx` | تغییر رمز |

### مصرف‌کنندگان مسیرهای منسوخ `/api/documents`

- وضعیت پس از ADM-020: **هیچ مصرف‌کنندهٔ زنده‌ای وجود ندارد**. `openBookChunkEditor`، `lib/api/documents.ts`، `use-document-creation.ts`، `ai-tab.tsx`، `insights-tab.tsx` و `doc-card.tsx` حذف شدند؛ صفحه/اجزای ویرایشگر فقط `lib/api/books` (فصل‌محور) را صدا می‌زنند.
- تنها ارجاع باقی‌مانده به `/api/documents/book-chunks/...` در `frontend/e2e/real-book-api.spec.ts` است که عمداً انتظار ۴۰۴ مسیر منسوخ را تأیید می‌کند.
- `frontend/src/lib/print/settings.ts` → خواندن `qalam-admin-print-defaults` از localStorage (`adminRaw`) همچنان برای ADM-070/071 باقی است.

## ۶. ذخیره‌سازی محلی مرتبط با مدیریت

| کلید | محل | اثر |
| --- | --- | --- |
| `qalam-admin-print-defaults` | `components/admin/print-defaults-panel.tsx` و `lib/print/settings.ts` | پیش‌فرض چاپ مدیر در مرورگر خود مدیر؛ روی کاربران دیگر اعمال نمی‌شود → ADM-070/071 |
| `qalam-admin-sidebar-collapsed` | `components/layout/admin-shell.tsx` | جمع‌شدن سایدبار (ترجیح UI، بی‌خطر) |
| `qalam-theme`, `design-settings`, `print templates/fonts/settings/presets`, `recovery-draft`, `goals` | بخش‌های دیگر | ترجیح شخصی؛ در دامنه مدیریتی فقط چاپ سراسری مشکل‌دار است |

## ۷. اجزای UI مشترک موجود

`components/ui/{alert,avatar,badge,button,card,dropdown,input,modal,select,skeleton,spinner,textarea}.tsx`؛ `components/guards/{can,require-auth,require-permission}.tsx`؛ `components/theme-toggle.tsx`؛ `providers/{theme,design-settings,auth}-provider.tsx` (نیاز به بازبینی در A04).

## ۸. تست‌های موجود مرتبط

| تست | مسیر |
| --- | --- |
| AdminService | `backend/QalamAkhar.Tests/Features/Admin/AdminServiceTests.cs` |
| MenuService | `backend/QalamAkhar.Tests/Features/Menus/MenuServiceTests.cs` |
| Auth | `backend/QalamAkhar.Tests/Features/Auth/AuthServiceTests.cs`، `Identity/JwtTokenServiceTests.cs` |
| Integration Admin users | `backend/QalamAkhar.Tests/Integration/AdminUsersIntegrationTests.cs` |
| Integration ابطال نشست | `backend/QalamAkhar.Tests/Integration/SessionRevocationIntegrationTests.cs` (نقش/غیرفعال/رمز/خروج) |
| BFF CSRF | `frontend/src/lib/server/csrf.test.ts` (`npm run test:admin-session`) |
| Integration concurrency PG | `backend/QalamAkhar.Tests/Integration/ConcurrencyPostgresTests.cs` (۳ شکست در خط مبنا → ADM-004) |
| Upload pipeline | `backend/QalamAkhar.Tests/Integration/BookUploadPipelineRegressionTests.cs` |
| Book/Chapter | `backend/QalamAkhar.Tests/Features/Books/*` |
| E2E | `frontend/e2e/{book-safety,password-change,real-book-api,real-book-archive-safety,real-book-ownership}.spec.ts`؛ کمکی: `admin-session.ts`, `chaptered_book.py` |
| Editor UI | `frontend/src/components/editor/*.test.tsx`، `frontend/src/lib/editor/chapter-view.test.ts` (در `npm run test:editor-ui`) |
| Chapter service | `backend/QalamAkhar.Tests/Features/Books/ChapterServiceTests.cs` (۸ تست: ذخیره/بازگردانی کهنه ۴۰۹، نسخهٔ نامعتبر، پذیرش/رد کهنه، analyze) |

## ۹. شکاف‌ها و شناسه‌های پیگیری

| شکاف | شاهد | شناسه |
| --- | --- | --- |
| ~~مسیرهای منسوخ `/api/documents` در ویرایشگر~~ | رفع شد در ADM-020..023 (`evidence/ADM-020.md`) | ADM-020..023 (VERIFIED) |
| KPI خانه از داده شخصی | `admin/page.tsx` | ADM-080 |
| صفحه مدیریت منو غایب | `MenusController` موجود، صفحه نیست | ADM-052 |
| سایدبار ثابت به‌جای منوی بانک | `config/menu.ts`, `admin-sidebar.tsx` | ADM-040/052 |
| دکمه بی‌عمل اعلان | `admin-shell.tsx` دکمه `Bell` | ADM-040 |
| پیش‌فرض چاپ در localStorage | `print-defaults-panel.tsx` | ADM-070/071 |
| نبود AuditLog | جدول/سرویس نیست | ADM-033/034 |
| نبود endpoint مدیریتی کتاب | `BooksController` فقط مالک‌محور | ADM-060..065 |
| `PrintController` با `[Authorize]` عمومی و بدون اعتبارسنجی اندازه | `PrintController.cs` | ADM-070 (بررسی امنیتی) |
| محافظت نشدن از آخرین مدیر/خودارتقایی | `AdminService` | ADM-031 |
| صفحه‌های signup/forgot-password بدون endpoint | `app/(auth)` | A03 (بررسی شود) |

## ADM-061 — پیمانه‌های کتاب

- `TotalChunks` تعداد کل فصل‌های شناسایی‌شده و `ProcessedChunks` تعداد پردازش‌شده است.
- اختلاف این دو در حین پردازش یا شکست طبیعی است.
- endpoint جزئیات: `GET /api/admin/books/{id}` (مجوز `Books.Metadata.View`).
