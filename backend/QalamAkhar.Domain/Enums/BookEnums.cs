namespace QalamAkhar.Domain.Enums;

/// <summary>
/// وضعیت چرخهٔ عمر یک کتاب در خط پردازش مقاوم به قطعی.
/// </summary>
public enum BookDocumentStatus
{
    /// <summary>فایل بارگذاری شده و در صف پردازش قرار گرفته است.</summary>
    Uploaded = 0,

    /// <summary>سند در حال چانک‌بندی است.</summary>
    Chunking = 1,

    /// <summary>چانک‌ها در حال پردازش و تولید پیشنهاد هستند.</summary>
    Processing = 2,

    /// <summary>همهٔ چانک‌ها پردازش شده و کتاب آمادهٔ ویرایش است.</summary>
    Ready = 3,

    /// <summary>پردازش با خطا متوقف شده است.</summary>
    Failed = 4
}

/// <summary>
/// وضعیت چرخهٔ عمر کتاب (سطح کتاب، نه چانک).
/// </summary>
public enum BookStatus
{
    /// <summary>فایل بارگذاری شده و در صف پردازش قرار گرفته است.</summary>
    Uploaded = 0,

    /// <summary>کتاب در حال پردازش است (فصل‌ها ساخته می‌شوند).</summary>
    Processing = 1,

    /// <summary>کتاب آمادهٔ ویرایش است.</summary>
    Ready = 2,

    /// <summary>پردازش با خطا متوقف شده است.</summary>
    Failed = 3
}

/// <summary>
/// وضعیت پردازش یک چانک کتاب.
/// </summary>
public enum BookChunkStatus
{
    /// <summary>در انتظار پردازش.</summary>
    Pending = 0,

    /// <summary>در حال پردازش (در صورت قطعی فرآیند به Pending بازگردانده می‌شود).</summary>
    Processing = 1,

    /// <summary>پردازش کامل شده و پیشنهادها تولید شده‌اند.</summary>
    Completed = 2,

    /// <summary>پردازش با خطا شکست خورده است.</summary>
    Failed = 3
}


