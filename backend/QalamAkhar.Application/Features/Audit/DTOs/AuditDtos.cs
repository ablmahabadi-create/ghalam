namespace QalamAkhar.Application.Features.Audit.DTOs;

/// <summary>یک رویداد حسابرسی برای نمایش در پنل (بدون داده حساس).</summary>
public sealed record AuditLogDto(
    Guid Id,
    DateTime OccurredAtUtc,
    Guid? ActorUserId,
    string ActorUsername,
    string? ActorRole,
    string Operation,
    string TargetType,
    string? TargetId,
    string Outcome,
    string? Reason,
    string? CorrelationId,
    string? MetadataJson);

/// <summary>پارامترهای فیلتر و صفحه‌بندی کوئری لاگ‌های حسابرسی.</summary>
public sealed record AuditQueryRequest(
    int Page = 1,
    int PageSize = 25,
    string? Operation = null,
    string? Outcome = null,
    string? ActorUsername = null,
    Guid? ActorUserId = null,
    string? TargetType = null,
    string? TargetId = null,
    string? CorrelationId = null,
    DateTime? FromUtc = null,
    DateTime? ToUtc = null);

/// <summary>نتیجهٔ صفحه‌بندی‌شدهٔ کوئری.</summary>
public sealed record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize);
