namespace QalamAkhar.Domain.Enums;

/// <summary>
/// ناحیهٔ سامانه که منو به آن تعلق دارد.
/// منوهای پنل سایت (ویراستار) و پنل مدیریت کاملاً جدا هستند و هرگز در یک سایدبار ترکیب نمی‌شوند.
/// </summary>
public enum MenuArea
{
    /// <summary>پنل سایت (میز کار ویراستار).</summary>
    Site = 1,

    /// <summary>پنل مدیریت سامانه.</summary>
    Admin = 2
}
