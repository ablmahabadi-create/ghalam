namespace QalamAkhar.Application.Features.Books.Processing;

/// <summary>
/// قرارداد نرمال‌سازی متن فارسی در لایهٔ C# (پیاده‌سازی با DNTPersianUtils.Core).
/// فقط برای متادیتای نمایشی مانند عنوان فصل/کتاب استفاده می‌شود؛ متن اصلی سند
/// هرگز تغییر نمی‌کند تا نگاشت آفست‌ها و خروجی docx سالم بماند.
/// </summary>
public interface IPersianTextNormalizer
{
    /// <summary>نرمال‌سازی یک عنوان تک‌خطی: ي/ك، نیم‌فاصله، اعراب، فاصله‌های تکراری.</summary>
    string NormalizeTitle(string text);
}
