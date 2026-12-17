namespace QalamAkhar.Domain.Entities;

/// <summary>
/// رویداد حسابرسی پایدار برای عملیات مدیریتی و حساس.
/// فقط از طریق سرویس حسابرسی نوشته می‌شود و هیچ جایگزینی/حذفی در کد برنامه ندارد.
/// </summary>
public class AuditLog
{
    /// <summary>شناسه یکتای رویداد.</summary>
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>زمان وقوع رویداد (UTC).</summary>
    public DateTime OccurredAtUtc { get; set; }

    /// <summary>شناسه کاربر عامل؛ در رویداد ناشناس تهی است.</summary>
    public Guid? ActorUserId { get; set; }

    /// <summary>عکس لحظه‌ای نام کاربر عامل تا پس از حذف حساب هم رویداد خوانا بماند.</summary>
    public string ActorUsername { get; set; } = string.Empty;

    /// <summary>نقش مؤثر لحظهٔ عمل (عکس لحظه‌ای).</summary>
    public string? ActorRole { get; set; }

    /// <summary>نام پایدار عملیات، مثل Users.RoleAssign یا Audit.Export.</summary>
    public string Operation { get; set; } = string.Empty;

    /// <summary>نوع هدف، مثل User، Role، Book یا Endpoint.</summary>
    public string TargetType { get; set; } = string.Empty;

    /// <summary>شناسه هدف (uuid یا کلید متنی)؛ در صورت نبود، تهی.</summary>
    public string? TargetId { get; set; }

    /// <summary>نتیجه: Success، Denied یا Failed.</summary>
    public string Outcome { get; set; } = string.Empty;

    /// <summary>دلیل کوتاه مجاز یا پیام خطای کوتاه بدون داده حساس.</summary>
    public string? Reason { get; set; }

    /// <summary>شناسه همبستگی درخواست برای ردیابی.</summary>
    public string? CorrelationId { get; set; }

    /// <summary>فقط تغییرات فیلدهای مجاز به صورت JSON (بدون متن کتاب، رمز، توکن و داده حساس).</summary>
    public string? MetadataJson { get; set; }
}
