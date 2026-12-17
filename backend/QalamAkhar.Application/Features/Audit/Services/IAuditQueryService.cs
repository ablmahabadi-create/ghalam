using QalamAkhar.Application.Features.Audit.DTOs;

namespace QalamAkhar.Application.Features.Audit.Services;

/// <summary>خواندن فقط‌خواندنی لاگ‌های حسابرسی با فیلتر و صفحه‌بندی سمت سرور.</summary>
public interface IAuditQueryService
{
    /// <summary>فهرست صفحه‌بندی‌شده با فیلترهای اختیاری.</summary>
    Task<PagedResult<AuditLogDto>> QueryAsync(AuditQueryRequest request, CancellationToken cancellationToken = default);

    /// <summary>خروجی محدود به صورت CSV (رشته). بیشینهٔ تعداد ردیف در پیاده‌سازی اعمال می‌شود.</summary>
    Task<string> ExportCsvAsync(AuditQueryRequest request, CancellationToken cancellationToken = default);
}
