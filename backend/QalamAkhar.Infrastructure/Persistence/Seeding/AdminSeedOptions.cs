namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// پیکربندی کاربر پیش‌فرض مدیر سامانه.
/// رمز عبور هیچ‌گاه در کد یا فایل پیکربندی ذخیره نمی‌شود و تنها از راه
/// متغیر محیطی <c>AdminSeed__Password</c> (یا کلید هم‌نام در Configuration) خوانده می‌شود.
/// </summary>
public sealed class AdminSeedOptions
{
    public const string SectionName = "AdminSeed";

    /// <summary>نام کاربری مدیر پیش‌فرض.</summary>
    public string Username { get; set; } = "admin";

    /// <summary>ایمیل مدیر پیش‌فرض.</summary>
    public string Email { get; set; } = "admin@qalamakhar.local";

    /// <summary>رمز اولیهٔ مدیر؛ در نبود مقدار پیکربندی، هنگام ساخت حساب به‌صورت تصادفی تولید می‌شود.</summary>
    public string? Password { get; set; }

    /// <summary>
    /// بازنشانی رمز مدیر موجود با مقدار <see cref="Password"/> هنگام راه‌اندازی.
    /// فقط برای بازیابی دسترسی در محیط محلی استفاده شود؛ چون در هر اجرا رمز را بازنویسی می‌کند.
    /// </summary>
    public bool ResetPassword { get; set; }

    /// <summary>نام نمایشی مدیر پیش‌فرض.</summary>
    public string FullName { get; set; } = "مدیر سامانه";

    /// <summary>
    /// مسیر فایل یک‌بارمصرفی که رمز اولیهٔ تولیدشدهٔ مدیر در آن نوشته می‌شود تا در لاگ پایدار چاپ نشود.
    /// مسیر نسبی نسبت به ریشه محتوای برنامه است. پیش‌فرض: <c>App_Data/initial-admin-password.txt</c>.
    /// </summary>
    public string? InitialPasswordFile { get; set; }
}
