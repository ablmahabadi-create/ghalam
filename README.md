# قلم آخر — ویراستار هوشمند فارسی

سامانهٔ ویراستاری متن فارسی با ویرایشگر زنده، پیشنهادهای چهارگانه (صحت، وضوح، جذابیت، لحن)، اهداف نگارشی، تاریخچهٔ نسخه‌ها و خروجی Word.

- بک‌اند: ASP.NET Core (.NET 8/10) + PostgreSQL
- فرانت‌اند: Next.js 16 (App Router) + TipTap

---

## اجرای سریع (ویندوز)

پیش‌نیازها: .NET SDK، Node.js 20.9 یا جدیدتر، PostgreSQL 17 با کاربر `postgres` و رمز `postgres`.

در ریشهٔ پروژه، در PowerShell:

```powershell
.\start.ps1
```

این اسکریپت API را روی پورت **5000** و سایت را روی **3000** بالا می‌آورد و مرورگر را باز می‌کند.

اگر PowerShell اجازهٔ اجرای اسکریپت نداد، یک بار:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

### ورود به سایت

| مورد | مقدار |
| --- | --- |
| آدرس | http://localhost:3000 |
| نام کاربری | `admin` |
| رمز عبور | در اولین اجرای API به‌صورت تصادفی ساخته و فقط در لاگ هشدار چاپ می‌شود |

اگر رمز را عوض کرده‌اید و آن را به یاد ندارید، آن را بازنشانی کنید:

```powershell
.\start.ps1 -ResetAdminPassword
```

برای تعیین دستی رمز جدید می‌توانید از `-Password` استفاده کنید. بدون این پارامتر، رمز تصادفی ساخته می‌شود و فقط یک بار نمایش داده می‌شود.

> کاربر مدیر فقط یک بار ساخته می‌شود. اگر `AdminSeed__Password` تنظیم نشده باشد، رمز اولیه تصادفی است و تغییر آن در اولین ورود اجباری خواهد بود.
> `AdminSeed__ResetPassword=true` تنها برای بازیابی دسترسی است؛ بعد از ورود موفق آن را اجرا نکنید.

---

## اجرای دستی

دو ترمینال جدا:

```powershell
# ترمینال ۱ — API
.\scripts\start-api.ps1

# ترمینال ۲ — فرانت‌اند
.\scripts\start-web.ps1          # حالت توسعه
.\scripts\start-web.ps1 -Prod    # اجرای بیلد تولیدی
```

### خطای «Network Error» در مرورگر

این خطا یعنی مرورگر نتوانسته به API وصل شود، نه اینکه رمز اشتباه است. سه علت رایج:

1. **API اجرا نشده است.** باید `http://localhost:5000` بالا باشد. با `.\start.ps1` هر دو سرویس با هم اجرا می‌شوند.
2. **آدرس سایت با `localhost` یکی نیست.** اگر سایت را با `127.0.0.1:3000` یا پورت دیگری باز کنید،
   CORS اجازه نمی‌دهد. آدرس‌های مجاز در `backend/QalamAkhar.Api/appsettings.json` بخش `Cors:Origins` تنظیم می‌شوند.
3. **PostgreSQL خاموش است.** سرویس `postgresql-x64-17` را اجرا کنید؛ API بدون پایگاه داده بالا نمی‌آید.

بررسی سلامت API:

```powershell
Invoke-WebRequest http://localhost:5000/api/auth/me -UseBasicParsing
```

پاسخ `401` یعنی API سالم است (فقط نشست ندارید). اگر اتصال برقرار نشد، API بالا نیست.

---

## ساختار پروژه

```
backend/    راه‌حل .NET (Api، Application، Domain، Infrastructure، Tests)
frontend/   اپلیکیشن Next.js
scripts/    اسکریپت‌های اجرای API و فرانت‌اند
start.ps1   اجرای یک‌کلیک هر دو سرویس
```

## آزمون‌ها

```powershell
cd backend
dotnet test

cd ..\frontend
npm run build
npm run test:proofreading
npm run test:print-templates
npm run test:editor-ui
```
