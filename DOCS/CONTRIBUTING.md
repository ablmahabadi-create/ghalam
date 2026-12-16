# مشارکت در قلم آخر

## گردش کار فازها

1. هر فاز را در شاخه‌ای جدا از `main` با نام `phase/NN-short-name` انجام دهید.
2. تغییرها را در commitهای کوچک Conventional Commits ثبت کنید؛ نمونه: `feat(books): add chapter history`، `fix(auth): validate forwarded headers` و `docs: update project status`. پیام commit انگلیسی باشد؛ توضیح فارسی را در بدنه بنویسید.
3. پیش از Pull Request، build و آزمون‌های مرتبط را اجرا کنید، endpointهای بی‌مصرف را حذف کنید و وضعیت رفتار/محدودیت را در `STATUS.md` به‌روز کنید.
4. چک‌لیست Pull Request را کامل کنید. فاز پس از سبزشدن CI و squash merge بسته می‌شود؛ سپس تگ نسخهٔ فاز ساخته می‌شود.

در این clone یک بار از ریشه `npm install` اجرا کنید تا hook محلی Husky فعال شود. workflow گیت‌هاب commitهای Pull Request را هم با commitlint بررسی می‌کند.

## Build

از ریشهٔ مخزن اجرا کنید:

- Windows PowerShell: `./scripts/build.ps1`
- Linux/macOS: `bash ./scripts/build.sh`

این اسکریپت‌ها وابستگی‌های فرانت‌اند را با pnpm نصب می‌کنند و بک‌اند و فرانت‌اند را build می‌کنند. .NET SDK، Node.js و pnpm باید نصب باشند.

## آزمون‌ها

فرانت‌اند از پوشهٔ `frontend`:

- `pnpm run test:proofreading`
- `pnpm run test:print-templates`
- `pnpm run test:editor-ui`
- `pnpm run test:e2e`

بک‌اند از ریشه:

- `dotnet test backend/QalamAkhar.Tests/QalamAkhar.Tests.csproj`

آزمون‌های یکپارچه و e2e به PostgreSQL و تنظیمات اتصال نیاز دارند. الگوی CI در `.github/workflows/verify.yml` سرویس PostgreSQL، رمز seed تست، اجرای API و نصب Chromium را نشان می‌دهد؛ مقادیر تست را در محیط محلی نگه دارید و secret را commit نکنید.

## قواعد طراحی و API

دامنهٔ هدف حول `Book`, `Chapter`, `Chunk`, `Revision`, `Suggestion`, `StyleGuide` و `Publisher` است. هر تغییر API باید هم‌زمان مصرف‌کنندهٔ فرانت‌اند را به‌روز کند. رفتار جدید کاربر و محدودیت‌های شناخته‌شده را در `STATUS.md` ثبت کنید.
