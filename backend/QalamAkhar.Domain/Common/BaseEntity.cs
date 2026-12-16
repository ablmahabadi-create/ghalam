namespace QalamAkhar.Domain.Common;

/// <summary>
/// ریشه سلسله‌مراتب وراثت برای تمام موجودیت‌های دامنه.
/// هر موجودیت دارای شناسه یکتای نوع Guid است.
/// </summary>
public abstract class BaseEntity
{
    /// <summary>شناسه یکتای موجودیت.</summary>
    public Guid Id { get; set; } = Guid.NewGuid();
}
