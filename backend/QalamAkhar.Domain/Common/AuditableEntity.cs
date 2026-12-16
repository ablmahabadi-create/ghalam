namespace QalamAkhar.Domain.Common;

/// <summary>
/// کلاس پایه برای موجودیت‌های نیازمند حسابرسی (Audit).
/// فیلدهای <see cref="CreatedAt"/> و <see cref="UpdatedAt"/> به‌صورت خودکار
/// در لایه Infrastructure (هنگام ذخیره‌سازی) مقداردهی می‌شوند.
/// </summary>
public abstract class AuditableEntity : BaseEntity
{
    /// <summary>زمان ایجاد رکورد (UTC).</summary>
    public DateTime CreatedAt { get; set; }

    /// <summary>شناسه کاربر ایجادکننده رکورد.</summary>
    public Guid? CreatedById { get; set; }

    /// <summary>زمان آخرین به‌روزرسانی رکورد (UTC).</summary>
    public DateTime? UpdatedAt { get; set; }

    /// <summary>شناسه کاربر آخرین به‌روزرسان رکورد.</summary>
    public Guid? UpdatedById { get; set; }
}
