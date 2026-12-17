using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>نسخهٔ ذخیره‌شدهٔ تنظیمات پیش‌فرض چاپ سامانه.</summary>
public sealed class PrintDefaultSetting : AuditableEntity
{
    /// <summary>JSON تنظیمات چاپ.</summary>
    public string SettingsJson { get; set; } = "{}";

    /// <summary>شناسهٔ بازبینی برای کنترل تعارض.</summary>
    public Guid Revision { get; set; } = Guid.NewGuid();

    /// <summary>شمارهٔ نسخهٔ ذخیره‌شده.</summary>
    public int Version { get; set; } = 1;
}