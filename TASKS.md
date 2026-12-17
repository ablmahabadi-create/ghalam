# فهرست کارهای نقشهٔ راه قلم آخر

هر فاز یک شاخه، یک Pull Request و یک تگ دارد. کارهای ریز هر فاز وقتی نوشته می‌شوند که آن فاز شروع شود، بر پایهٔ کد واقعی همان روز.

## خلاصه

| فاز | موضوع | شاخه | تگ | وضعیت |
|---|---|---|---|---|
| ۰ | نظم مخزن | `phase/00-repo-hygiene` | `v0.1.0` | انجام شد |
| ۱ | امنیت | `phase/01-security` | `v0.2.0` | انجام شد |
| ۲ | مدل فقط‌کتاب | `phase/02-book-only-model` | `v0.3.0` | انجام شد |
| ۳ | موتور واحد ویراستاری | `phase/03-single-engine` | `v0.4.0` | در حال انجام |
| ۴ | ذخیره‌سازی و Docker | `phase/04-storage-and-docker` | `v0.5.0` | شروع نشده |
| ۵ | خروجی Word و Track Changes | `phase/05-word-export` | `v0.6.0` | شروع نشده |
| ۶ | پیشنهادهای مدل زبانی | `phase/06-llm-suggestions` | `v0.7.0` | شروع نشده |
| ۷ | آزمون سرتاسری (e2e) | `phase/07-e2e` | `v0.8.0` | شروع نشده |

فازهای ۸ تا ۱۰ هنگام رسیدن به آن‌ها به این جدول افزوده می‌شوند.

## مأموریت پنل مدیریت و پایگاه داده

- ردیابی مستقل A00 تا A09 در [DOCS/admin/TASKS.csv](DOCS/admin/TASKS.csv) و گزارش خوانا در [DOCS/admin/PROGRESS.md](DOCS/admin/PROGRESS.md) است.
- نقطه ادامه: [DOCS/admin/HANDOFF.md](DOCS/admin/HANDOFF.md) — دستور اجرایی: [DOCS/admin/ADMIN_MASTER.md](DOCS/admin/ADMIN_MASTER.md).
- به‌روزرسانی A02 (ADM-020..023): ویرایشگر فقط‌کتاب و فصل‌محور شد؛ گزارش: [DOCS/admin/PROGRESS.md](DOCS/admin/PROGRESS.md) و شواهد در `DOCS/admin/evidence/`.

## فاز ۰: نظم مخزن (`phase/00-repo-hygiene`)

- [x] 0.1 `package.json` ریشه با husky
- [x] 0.2 commitlint و هوک `commit-msg`
- [x] 0.3 ساخت `TASKS.md` و `STATUS.md`
- [x] 0.4 ثبت وضعیت پایهٔ بیلد و آزمون بک‌اند و فرانت‌اند در `STATUS.md`
- [x] بستن فاز ۰: ادغام PR و تگ `v0.1.0`

## فاز ۳: موتور واحد ویراستاری (`phase/03-single-engine`)

- [x] 3.1 استخراج یک نقطهٔ ورود واحد `analyzeProofreading` در `frontend/src/lib/proofreading/engine.ts` (ترکیب همهٔ گذرها).
- [x] 3.2 پوشش تست برای موتور واحد (`engine.test.ts`).
- [x] 3.3 اسکلت Web Worker در `frontend/src/workers/proofreading.worker.ts` (بارگذاری واژه‌نامه و اجرای موتور خارج از رشتهٔ اصلی).
- [ ] 3.4 اتصال ویراستار به Worker و مدیریت async (در صورت نیاز).
- [ ] 3.5 اتصال `AnalyzeAsync` بک‌اند به موتور (فاز بعدی / worker مستقل).
