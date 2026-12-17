using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Middleware;

/// <summary>
/// ثبت رویداد Denied برای پاسخ‌های ۴۰۳ کاربران احراز هویت‌شده.
/// خطای ثبت لاگ هرگز پاسخ اصلی را تغییر نمی‌دهد و موفقیت کاذب نمی‌سازد.
/// </summary>
public sealed class AuditDeniedAccessMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<AuditDeniedAccessMiddleware> _logger;

    public AuditDeniedAccessMiddleware(RequestDelegate next, ILogger<AuditDeniedAccessMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    /// <summary>پردازش درخواست و ثبت رویداد رد دسترسی پس از پاسخ ۴۰۳.</summary>
    public async Task InvokeAsync(HttpContext context, IAuditLogService auditLog)
    {
        await _next(context);

        if (context.Response.StatusCode != StatusCodes.Status403Forbidden
            || context.User.Identity?.IsAuthenticated != true)
        {
            return;
        }

        try
        {
            var path = context.Request.Path.Value ?? "/";
            var target = $"{context.Request.Method} {path}";
            if (target.Length > 100) target = target[..100];
            await auditLog.RecordAsync(
                new AuditLogRecord(
                    AuditOperations.AccessDenied,
                    "Endpoint",
                    target,
                    AuditOutcomes.Denied,
                    "دسترسی لازم وجود ندارد"),
                CancellationToken.None);
        }
        catch (Exception exception)
        {
            _logger.LogWarning(exception, "ثبت رویداد رد دسترسی ناموفق بود.");
        }
    }
}
