using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Audit.DTOs;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Features.Audit.Services;

/// <summary>پیاده‌سازی خواندن لاگ‌های حسابرسی با فیلتر، صفحه‌بندی و خروجی CSV محدود.</summary>
public sealed class AuditQueryService : IAuditQueryService
{
    /// <summary>بیشینهٔ اندازهٔ صفحه برای جلوگیری از بار بزرگ.</summary>
    public const int MaxPageSize = 100;

    /// <summary>بیشینهٔ تعداد ردیف در خروجی CSV.</summary>
    public const int MaxExportRows = 10000;

    private readonly IApplicationDbContext _db;

    public AuditQueryService(IApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<PagedResult<AuditLogDto>> QueryAsync(AuditQueryRequest request, CancellationToken cancellationToken = default)
    {
        var pageSize = Math.Clamp(request.PageSize <= 0 ? 25 : request.PageSize, 1, MaxPageSize);
        var page = request.Page <= 0 ? 1 : request.Page;

        var query = ApplyFilters(_db.AuditLogs.AsNoTracking(), request);

        var total = await query.CountAsync(cancellationToken);

        var items = await query
            .OrderByDescending(a => a.OccurredAtUtc)
            .ThenBy(a => a.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new AuditLogDto(
                a.Id,
                a.OccurredAtUtc,
                a.ActorUserId,
                a.ActorUsername,
                a.ActorRole,
                a.Operation,
                a.TargetType,
                a.TargetId,
                a.Outcome,
                a.Reason,
                a.CorrelationId,
                a.MetadataJson))
            .ToListAsync(cancellationToken);

        return new PagedResult<AuditLogDto>(items, total, page, pageSize);
    }

    public async Task<string> ExportCsvAsync(AuditQueryRequest request, CancellationToken cancellationToken = default)
    {
        // خروجی همیشه با صفحهٔ اول و بیشینهٔ ردیف محدود می‌شود.
        var exportRequest = request with { Page = 1, PageSize = MaxExportRows };

        var items = await ApplyFilters(_db.AuditLogs.AsNoTracking(), exportRequest)
            .OrderByDescending(a => a.OccurredAtUtc)
            .ThenBy(a => a.Id)
            .Take(MaxExportRows)
            .Select(a => new AuditLogDto(
                a.Id,
                a.OccurredAtUtc,
                a.ActorUserId,
                a.ActorUsername,
                a.ActorRole,
                a.Operation,
                a.TargetType,
                a.TargetId,
                a.Outcome,
                a.Reason,
                a.CorrelationId,
                a.MetadataJson))
            .ToListAsync(cancellationToken);

        var sb = new System.Text.StringBuilder();
        sb.AppendLine("Id,OccurredAtUtc,ActorUserId,ActorUsername,ActorRole,Operation,TargetType,TargetId,Outcome,Reason,CorrelationId,MetadataJson");
        foreach (var row in items)
        {
            sb.Append(CsvEscape(row.Id.ToString()));
            sb.Append(',');
            sb.Append(CsvEscape(row.OccurredAtUtc.ToString("O")));
            sb.Append(',');
            sb.Append(CsvEscape(row.ActorUserId?.ToString() ?? string.Empty));
            sb.Append(',');
            sb.Append(CsvEscape(row.ActorUsername));
            sb.Append(',');
            sb.Append(CsvEscape(row.ActorRole ?? string.Empty));
            sb.Append(',');
            sb.Append(CsvEscape(row.Operation));
            sb.Append(',');
            sb.Append(CsvEscape(row.TargetType));
            sb.Append(',');
            sb.Append(CsvEscape(row.TargetId ?? string.Empty));
            sb.Append(',');
            sb.Append(CsvEscape(row.Outcome));
            sb.Append(',');
            sb.Append(CsvEscape(row.Reason ?? string.Empty));
            sb.Append(',');
            sb.Append(CsvEscape(row.CorrelationId ?? string.Empty));
            sb.Append(',');
            sb.Append(CsvEscape(row.MetadataJson ?? string.Empty));
            sb.AppendLine();
        }
        return sb.ToString();
    }

    private static IQueryable<AuditLog> ApplyFilters(IQueryable<AuditLog> query, AuditQueryRequest request)
    {
        if (!string.IsNullOrWhiteSpace(request.Operation))
        {
            query = query.Where(a => a.Operation == request.Operation.Trim());
        }
        if (!string.IsNullOrWhiteSpace(request.Outcome))
        {
            query = query.Where(a => a.Outcome == request.Outcome.Trim());
        }
        if (request.ActorUserId is Guid actorId)
        {
            query = query.Where(a => a.ActorUserId == actorId);
        }
        if (!string.IsNullOrWhiteSpace(request.ActorUsername))
        {
            query = query.Where(a => a.ActorUsername.Contains(request.ActorUsername.Trim()));
        }
        if (!string.IsNullOrWhiteSpace(request.TargetType))
        {
            query = query.Where(a => a.TargetType == request.TargetType.Trim());
        }
        if (!string.IsNullOrWhiteSpace(request.TargetId))
        {
            query = query.Where(a => a.TargetId == request.TargetId.Trim());
        }
        if (!string.IsNullOrWhiteSpace(request.CorrelationId))
        {
            query = query.Where(a => a.CorrelationId == request.CorrelationId.Trim());
        }
        if (request.FromUtc is DateTime from)
        {
            query = query.Where(a => a.OccurredAtUtc >= from);
        }
        if (request.ToUtc is DateTime to)
        {
            query = query.Where(a => a.OccurredAtUtc <= to);
        }
        return query;
    }

    /// <summary>محافظت در برابر تفسیر فرمول در CSV: پیشوند کاراکترهای خطرناک.</summary>
    private static string CsvEscape(string value)
    {
        if (string.IsNullOrEmpty(value)) return string.Empty;

        // محافظت در برابر تزریق فرمول (Excel/Sheets).
        if (value.StartsWith("=") || value.StartsWith("+") || value.StartsWith("-") || value.StartsWith("@") || value.StartsWith("\t") || value.StartsWith("\r"))
        {
            value = "'" + value;
        }

        if (value.Contains(',') || value.Contains('"') || value.Contains('\n') || value.Contains('\r'))
        {
            return "\"" + value.Replace("\"", "\"\"") + "\"";
        }
        return value;
    }
}
