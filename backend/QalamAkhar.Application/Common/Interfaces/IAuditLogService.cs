namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>داده‌های یک رویداد حسابرسی برای ثبت؛ فقط فیلدهای مجاز.</summary>
public sealed record AuditLogRecord(
    string Operation,
    string TargetType,
    string? TargetId,
    string Outcome,
    string? Reason = null,
    Guid? ActorUserId = null,
    string? ActorUsername = null,
    string? ActorRole = null,
    IReadOnlyDictionary<string, string?>? Metadata = null);

/// <summary>ثبت رویدادهای حسابرسی مدیریتی و حساس.</summary>
public interface IAuditLogService
{
    /// <summary>ثبت یک رویداد در جدول AuditLogs (بدون متن کتاب، رمز، توکن یا داده حساس).</summary>
    Task RecordAsync(AuditLogRecord record, CancellationToken cancellationToken = default);
}
