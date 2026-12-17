using System.Collections.Generic;
using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Audit.DTOs;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی فقط‌خواندنی لاگ‌های حسابرسی با فیلتر و صفحه‌بندی سمت سرور.
/// هیچ endpoint ویرایش یا حذف وجود ندارد (حفاظت در برابر دستکاری).
/// </summary>
[ApiController]
[Route("api/admin/audit")]
public sealed class AuditController : ControllerBase
{
    private readonly IAuditQueryService _auditQueryService;
    private readonly IAuditLogService _auditLogService;
    private readonly ICurrentUserService _currentUser;

    public AuditController(
        IAuditQueryService auditQueryService,
        IAuditLogService auditLogService,
        ICurrentUserService currentUser)
    {
        _auditQueryService = auditQueryService;
        _auditLogService = auditLogService;
        _currentUser = currentUser;
    }

    /// <summary>فهرست صفحه‌بندی‌شدهٔ لاگ‌های حسابرسی با فیلترهای اختیاری.</summary>
    [HttpGet]
    [HasPermission(Permissions.AuditView)]
    public async Task<ActionResult<IApiResponse<PagedResult<AuditLogDto>>>> Get(
        [FromQuery] AuditQueryRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _auditQueryService.QueryAsync(request, cancellationToken);
        return Ok(ApiResponse<PagedResult<AuditLogDto>>.Ok(result));
    }

    /// <summary>
    /// خروجی محدود CSV با مجوز مستقل Audit.Export.
    /// دریافت خروجی خود در AuditLogs با عملیات Audit.Export ثبت می‌شود.
    /// </summary>
    [HttpGet("export")]
    [HasPermission(Permissions.AuditExport)]
    public async Task<IActionResult> Export(
        [FromQuery] AuditQueryRequest request,
        CancellationToken cancellationToken)
    {
        var csv = await _auditQueryService.ExportCsvAsync(request, cancellationToken);

        // ثبت خود دریافت خروجی (موفق) پس از تولید محتوا.
        await _auditLogService.RecordAsync(
            new AuditLogRecord(
                AuditOperations.AuditExport,
                "AuditLog",
                null,
                AuditOutcomes.Success,
                Metadata: new Dictionary<string, string?>
                {
                    ["rowCount"] = csv.Split('\n').Length.ToString(),
                    ["filters"] = BuildFilterSummary(request)
                }),
            cancellationToken);

        var bytes = System.Text.Encoding.UTF8.GetPreamble().Concat(System.Text.Encoding.UTF8.GetBytes(csv)).ToArray();
        return File(bytes, "text/csv; charset=utf-8", "audit-log.csv");
    }

    private static string BuildFilterSummary(AuditQueryRequest request)
    {
        var parts = new List<string>();
        if (!string.IsNullOrWhiteSpace(request.Operation)) parts.Add($"operation={request.Operation}");
        if (!string.IsNullOrWhiteSpace(request.Outcome)) parts.Add($"outcome={request.Outcome}");
        if (request.ActorUserId is Guid aid) parts.Add($"actorId={aid}");
        if (!string.IsNullOrWhiteSpace(request.ActorUsername)) parts.Add($"actor={request.ActorUsername}");
        if (!string.IsNullOrWhiteSpace(request.TargetType)) parts.Add($"targetType={request.TargetType}");
        if (!string.IsNullOrWhiteSpace(request.TargetId)) parts.Add($"targetId={request.TargetId}");
        if (!string.IsNullOrWhiteSpace(request.CorrelationId)) parts.Add($"correlation={request.CorrelationId}");
        if (request.FromUtc is DateTime f) parts.Add($"from={f:O}");
        if (request.ToUtc is DateTime t) parts.Add($"to={t:O}");
        return string.Join(';', parts);
    }
}
