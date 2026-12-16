namespace QalamAkhar.Domain.Enums;

/// <summary>
/// دستهٔ پیشنهاد ویرایشی؛ هم‌راستا با چهار ستون امتیاز در رابط کاربری.
/// </summary>
public enum SuggestionCategory
{
    /// <summary>صحت: املا، نیم‌فاصله، علائم نگارشی و حروف عربی.</summary>
    Correctness = 0,

    /// <summary>وضوح: جمله‌های طولانی، عبارات مبهم و واژه‌های زائد.</summary>
    Clarity = 1,

    /// <summary>جذابیت: فعل‌های ضعیف، پرگویی و تکرار قیدها.</summary>
    Engagement = 2,

    /// <summary>لحن و ارائه: هم‌خوانی با اهداف سند و ساختار پاراگراف.</summary>
    Delivery = 3,
}

/// <summary>
/// وضعیت بررسی یک پیشنهاد توسط کاربر.
/// </summary>
public enum SuggestionStatus
{
    /// <summary>در انتظار تصمیم کاربر.</summary>
    Pending = 0,

    /// <summary>پذیرفته و در متن اعمال شده است.</summary>
    Accepted = 1,

    /// <summary>رد شده است.</summary>
    Dismissed = 2,
}

/// <summary>
/// درجهٔ اهمیت پیشنهاد که در وزن‌دهی امتیاز مؤثر است.
/// </summary>
public enum SuggestionSeverity
{
    /// <summary>کم‌اهمیت (سلیقه‌ای).</summary>
    Low = 0,

    /// <summary>متوسط (خوانایی).</summary>
    Medium = 1,

    /// <summary>مهم (خطای قطعی).</summary>
    High = 2,
}
