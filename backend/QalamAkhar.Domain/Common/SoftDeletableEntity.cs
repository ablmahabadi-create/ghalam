namespace QalamAkhar.Domain.Common;

/// <summary>
/// قرارداد حذف نرم؛ موجودیت‌های پیاده‌ساز این قرارداد از کوئری‌های پیش‌فرض فیلتر می‌شوند.
/// </summary>
public interface ISoftDeletable
{
    /// <summary>آیا رکورد حذف منطقی شده است.</summary>
    bool IsDeleted { get; set; }

    /// <summary>زمان حذف منطقی رکورد (UTC).</summary>
    DateTime? DeletedAt { get; set; }
}

/// <summary>
/// کلاس پایه برای موجودیت‌های نیازمند حذف نرم (Soft Delete).
/// تنها در صورت نیاز، موجودیت‌ها از این کلاس ارث‌بری می‌کنند.
/// </summary>
public abstract class SoftDeletableEntity : AuditableEntity, ISoftDeletable
{
    /// <summary>آیا رکورد حذف منطقی شده است.</summary>
    public bool IsDeleted { get; set; }

    /// <summary>زمان حذف منطقی رکورد (UTC).</summary>
    public DateTime? DeletedAt { get; set; }
}
