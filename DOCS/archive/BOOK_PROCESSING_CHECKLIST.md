# چک‌لیست پردازش کتاب مقاوم به قطعی (Crash-Safe Book Processing)

> قاعدهٔ این فایل: هیچ تیکی «[x]» فقط پس از یک آزمون واقعی و ثبت خروجی آن گذاشته می‌شود.
> مخزن اصلی و تنها مقصد push: `ablmahabadi-create/Ghalam_e_Akhar`

## ۰. همگام‌سازی مخزن
- [x] بررسی `git status` / شاخه / تاریخچهٔ commitها و گزارش خروجی واقعی
  - شاخهٔ کاری `main`؛ همهٔ commitها به مخزن اصلی رسیده‌اند: fix(admin)، feat(panels) ۱ و ۲، test(panels)،
    docs checklist، feat(books) ۱ تا ۳، fixهای migration/snapshot/service و test(books)
- [x] push تغییرات محلی سالم (جداسازی پنل مدیریت/سایت) با commitهای معنادار
- [x] ساخت `DOCS/archive/BOOK_PROCESSING_CHECKLIST.md` (همین فایل)
- [x] بازبینی مجدد تطابق کامل مخزن (blob SHA همهٔ ۲۵۷ فایل با بازسازی درخت‌های git در ۱۴۰۴/۰۹/۱۴):
      همهٔ مسیرها یکسان، به‌جز `AuthServiceTests.cs` که در مخزن نسخهٔ خراب قرار گرفته بود
      (حذف اشتباهی `using Microsoft.Extensions.Options` و `Assert` → خطای کامپایل و شکست تست)
      که با نسخهٔ سالم محلی جایگزین شد؛ فایل اضافی `frontend/package-lock.json` در نسخهٔ محلی
      نیز حذف شد تا دقیقاً با مخزن یکسان شود

## ۱. زیرساخت پردازش پس‌زمینه
- [x] بستهٔ DocumentFormat.OpenXml 3.5.1 در CPM و پروژهٔ Infrastructure ثبت شده است
- [x] صف درون‌فرآیندی `Channel<Guid>` تک‌خواننده (`BookProcessingChannel`) + `BookProcessingWorker : BackgroundService`
- [x] بازیابی راه‌اندازی در `StartAsync` → `RecoverInterruptedAsync`: چانک‌های گیرکرده در `Processing` به `Pending`
      برمی‌گردند، چانک‌های ناقصِ کتاب‌های `Chunking` حذف و کتاب‌های نیمه‌کاره دوباره در صف قرار می‌گیرند
- [x] پردازش هر چانک در یک ذخیره‌سازی اتمیک: `Status=Completed` چانک + پیشنهادها + افزایش `ProcessedChunks` کتاب
      در یک `SaveChangesAsync` (یک تراکنش EF)
- آزمون: `BookProcessingWorkerTests` (۴ آزمون — چرخهٔ کامل، بازیابی Processing، بازیابی Chunking، شکست)

## ۲. مدل‌ها و پایگاه داده
- [x] موجودیت `BookDocument` (فیلدهای کامل + وضعیت Uploaded/Chunking/Processing/Ready/Failed)
- [x] موجودیت `BookChunk` (فیلدهای کامل + ElementMappingJson + وضعیت Pending/Processing/Completed/Failed)
- [x] موجودیت `ChunkSuggestion` (دستهٔ صحت/وضوح/جذابیت/لحن + بازهٔ آفست + Pending/Accepted/Dismissed)
- [x] ثبت DbSetها در `AppDbContext` و `IApplicationDbContext`
- [x] Migration «20261204212939_AddBookProcessing» روی زنجیرهٔ موجود + هم‌گام‌سازی Snapshot
      (پروب دومین Migration، Up/Down خالی داد — نشانهٔ سازگاری کامل Snapshot با مدل)

## ۳. حفظ ۱۰۰٪ ساختار docx (ویرایش در سطح Run)
- [x] فایل اصلی docx عیناً ذخیره می‌شود (`LocalBookFileStorage` زیر `App_Data/books`) و هرگز نوشته نمی‌شود؛
      خروجی همیشه روی یک کپی در حافظه ساخته می‌شود (`Export_ShouldNotModifyOriginalStreamContent`)
- [x] استخراج فقط متن پاراگراف‌ها همراه `ElementMappingJson` (ایندکس پاراگراف در سند؛ سلول‌های جدول هم پوشش داده می‌شوند)
- [x] خروجی (`DocxBookExporter`): کپی فایل اصلی + باز کردن با OpenXml + **ویرایش در سطح `Run`**:
      برای هر پاراگراف متن فعلی از دنبالهٔ `w:t` ساخته می‌شود، پیشوند/پسوند مشترک با متن ویراسته
      دست‌نخورده می‌ماند و فقط بازهٔ میانی در همان Runهایی که آن را پوشش می‌دهند جایگزین می‌شود؛
      بنابراین `w:rPr` (بولد، ایتالیک، زیرخط، رنگ، فونت، اندازه، RTL) هر Run دیگر حفظ می‌گردد.
      پاراگراف هرگز به رشتهٔ ساده تبدیل و Runهایش بازنویسی نمی‌شوند.
- [x] تصاویر/اشیای گرافیکی (`w:drawing`, `w:pict`): هرگز حذف یا بازسازی نمی‌شوند؛ چون فقط `w:t`
      خوانده و نوشته می‌شود، المان‌های غیرمتنی و رابطهٔ ImagePart (`r:embed`) سالم می‌مانند
- [x] جدول‌ها (`w:tbl`): ساختار، حاشیه و سلول‌ها دست‌نخورده؛ جدول در چانک‌بندی هم یک بلوک اتمیک است
- [x] پاورقی‌ها: `w:footnoteReference` داخل Run دست‌نخورده می‌ماند و `FootnotesPart` نوشته نمی‌شود
- آزمون: `Export_ShouldReplaceOnlyEditedParagraphsAndKeepStructure`، `Export_WithUnchangedChunk`،
  `Export_ShouldKeepFormattingOfUntouchedRuns` (بولد/ایتالیک/فونت/اندازهٔ Run میانی حفظ و Runها حذف نمی‌شوند)،
  `Export_ShouldKeepRunPropertiesOfRunsWhoseTextIsRemoved`، `Export_WithMismatchedMapping_ShouldLeaveDocumentUntouched`،
  `Export_ShouldNotModifyOriginalStreamContent`

## ۴. چانک‌بندی هوشمند (بازهٔ واژه از appsettings.json)
- [x] بخش `BookChunking` در `appsettings.json`: `MinWords = 300`، `TargetWords = 1000`، `MaxWords = 1200`
      (بازهٔ بهینهٔ ۸۰۰ تا ۱۲۰۰ واژه) — کلاس `ChunkingOptions` و ثبت با `services.Configure<ChunkingOptions>`
- [x] تفکیک فصل بر اساس Heading 1/2 در سطح بدنهٔ سند (عنوان چانک از متن سرتیتر)
- [x] شکست فقط در پایان پاراگراف کامل؛ هرگز وسط جمله یا وسط پاراگراف (`ShouldBreak` روی مرز بلوک)
- [x] فصل بلندتر از ۱۲۰۰ واژه در چانک‌های ۸۰۰ تا ۱۲۰۰ واژه‌ای با پسوند «(ادامه)» شکسته می‌شود
- [x] موازنهٔ چانک‌های ادامه: چانک کوتاه‌تر از ۳۰۰ واژه با انتقال پاراگراف‌های پایانی چانک پیشین یا
      ادغام در آن به کمینه می‌رسد (بدون عبور از سقف ۱۲۰۰)
- [x] جلوگیری از تیتر تنها: سرتیتر همیشه چانک تازه باز می‌کند و سرتیترهای پایانی چانک در آستانهٔ شکست
      به چانک بعدی منتقل می‌شوند تا هیچ‌گاه بدون پاراگراف زیرمجموعه در انتهای چانک نمانند
- [x] جدول‌ها بلوک اتمیک‌اند: هیچ جدولی (و جدول تودرتو) بین دو چانک نصف نمی‌شود
- [x] نرمال‌سازی عنوان فصل با `DNTPersianUtils.Core` (ي/ك، نیم‌فاصله، اعراب، خط تیره) در
      `PersianTextNormalizer` با قرارداد `IPersianTextNormalizer`؛ متن اصلی سند دست نمی‌خورد
- آزمون: `DocxBookChunkerTests` (۸ آزمون — مرز سرتیترها، فصل بلند ۴۰ پاراگراف، موازنهٔ کمینه،
  یکپارچگی جدول، تیتر تنها، نگاشت کامل، بازهٔ پیکربندی‌شده، سند خالی)

## ۵. آزمون Round-Trip واقعی روی docx
- [x] ساخت سند نمونه با سرتیتر Heading1، پاراگراف دارای کلمهٔ بولد و ایتالیک (با فونت/اندازه/رنگ)،
      تصویر (ImagePart + `w:drawing`)، جدول ۲×۲ با حاشیه و پاورقی واقعی (`FootnotesPart`)
- [x] عبور از چانک‌بندی → ویرایش متن چانک → بازسازی خروجی و بررسی خودکار:
      `w:rPr` (بولد/ایتالیک/فونت/اندازه/رنگ) بایت‌به‌بایت همان مقدار، `w:drawing` = ۱، `w:tbl` = ۱ با ۴ سلول،
      `w:footnoteReference` = ۱، متن پاورقی سالم، رابطهٔ تصویر قابل بازشدن، شمار پاراگراف‌ها ثابت،
      فایل اصلی بدون تغییر
- [x] اعتبارسنجی خروجی با `OpenXmlValidator` — صفر خطای اسکیما (سند نمونهٔ آزمون هم پیش از خروجی معتبر است)
- آزمون: `DocxBookRoundTripTests` (۲ آزمون — Round-Trip کامل با ویرایش، و Round-Trip بدون ویرایش)

## ۶. APIها
- [x] `POST /api/books/upload` — بارگذاری docx (حد ۱۰۰MB) و ورود به صف پردازش
- [x] `GET /api/books/{id}/status` — وضعیت، درصد پیشرفت و LastEditedChunkIndex
- [x] `GET /api/books/{id}/chunks` — چانک‌ها همراه پیشنهادها
- [x] `PUT /api/books/{id}/progress` — ثبت آخرین چانک در حال ویرایش (با اعتبارسنجی محدوده)
- [x] `POST .../suggestions/{id}/accept` و `/dismiss` — بازسازی امن متن ویراسته (اعمال همهٔ پذیرفته‌شده‌ها از انتها به آغاز)
- [x] `GET /api/books/{id}/export` — خروجی docx ویراسته با حفظ ساختار
- محافظت: همه زیر مجوز «Site.Access» پنل سایت؛ بررسی مالکیت کتاب در سرویس (خطای یافت‌نشَد بدون افشا)

## ۷. پروف‌ریدر متن
- [x] رابط `ITextProofreader` قابل گسترش (پیشنهاد خام + RuleId؛ موتورهای NLP/LLM آینده به زنجیره اضافه می‌شوند)
- [x] پیاده‌سازی اولیهٔ `PersianBasicProofreader`: نیم‌فاصله (می/نمی، ها/های/هایی/تر/ترین) و اصلاح ي→ی و ك→ک
- آزمون: `PersianBasicProofreaderTests` (۶ آزمون — صحت آفست با تطبیق Substring، متن درست بدون پیشنهاد، مرتب‌سازی)

## ۸. ساخت، آزمون و انتشار
- [x] بستهٔ `DNTPersianUtils.Core` ۷.۰.۳ در CPM (`Directory.Packages.props`) و پروژهٔ Infrastructure ثبت شد
- [x] `dotnet build QalamAkhar.slnx` — خروجی واقعی: «0 Error(s), 0 Warning(s) — Build succeeded.»
- [x] `dotnet test QalamAkhar.slnx` — خروجی واقعی: «Passed! - Failed: 0, Passed: 117, Skipped: 0, Total: 117»
      (پس از بازبینی چانک‌بند/خروجی: ۸ آزمون چانک‌بند + ۴ آزمون خروجی + ۲ آزمون Round-Trip جدید،
      به‌همراه آزمون‌های موجود Books و بقیهٔ پروژه)
- [x] به‌روزرسانی همین چک‌لیست با تیک
- [x] commitهای معنادار جداگانه (مدل/قرارداد، زیرساخت، API، migration، آزمون‌ها)
- [x] push همهٔ تغییرات به مخزن اصلی و گزارش خروجی واقعی دستورها
      (تطبیق blob SHA همهٔ فایل‌های migration: Designer، body و Snapshot با نسخهٔ محلی یکسان شد)
- [x] اجرای مجدد پس از تعمیر فایل تست: «Build succeeded. 0 Warning(s), 0 Error(s)» و
      «Passed! - Failed: 0, Passed: 106, Skipped: 0, Total: 106»؛ push نسخهٔ سالم
      `AuthServiceTests.cs` به مخزن و تطبیق blob SHA پس از push
- [x] بازبینی حرفه‌ای چانک‌بندی/بازسازی (این دور): ویرایش سطح Run در خروجی، بازهٔ واژه از پیکربندی،
      جدول اتمیک، تیتر تنها، موازنهٔ کمینه، نرمال‌سازی عنوان با DNTPersianUtils.Core و آزمون Round-Trip واقعی؛
      ساخت: «0 Warning(s), 0 Error(s) — Build succeeded.» و آزمون: «Passed! - Failed: 0, Passed: 117,
      Skipped: 0, Total: 117»؛ commit `673b012` و push به `main`: `80199fb..673b012`
