namespace QalamAkhar.Domain.Entities;

/// <summary>
/// ترجیحات اختصاصی یک حساب مدیر (ستون‌ها، چیدمان، فیلترهای مجاز).
/// شناسه کاربر کلید اصلی و FK به Users است؛ هر حساب فقط ردیف خودش را دارد.
/// </summary>
public class AdminPreference
{
    /// <summary>شناسه کاربر (PK و FK → Users).</summary>
    public Guid UserId { get; set; }

    /// <summary>JSON ترجیحات (فقط کلیدهای مجاز).</summary>
    public string PreferencesJson { get; set; } = "{}";

    /// <summary>زمان آخرین تغییر (UTC).</summary>
    public DateTime UpdatedAtUtc { get; set; }
}
