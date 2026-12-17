using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Features.Audit.Services;

/// <summary>
/// ثبت رویداد حسابرسی در جدول AuditLogs.
/// عامل از نشست جاری خوانده می‌شود و در صورت نیاز نام/نقش لحظه‌ای از پایگاه داده می‌آید.
/// در موفقیت، همین <see cref="IApplicationDbContext"/> استفاده می‌شود تا همراه تغییر در
/// همان تراکنش ثبت شود.
/// </summary>
public sealed class AuditLogService : IAuditLogService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTime _dateTime;
    private readonly IRequestContext? _requestContext;

    public AuditLogService(
        IApplicationDbContext db,
        ICurrentUserService currentUser,
        IDateTime dateTime,
        IRequestContext? requestContext = null)
    {
        _db = db;
        _currentUser = currentUser;
        _dateTime = dateTime;
        _requestContext = requestContext;
    }

    /// <inheritdoc />
    public async Task RecordAsync(AuditLogRecord record, CancellationToken cancellationToken = default)
    {
        var actorId = record.ActorUserId ?? _currentUser.UserId;
        var username = record.ActorUsername ?? string.Empty;
        var role = record.ActorRole;

        if (actorId is Guid id && (string.IsNullOrEmpty(username) || role is null))
        {
            var actor = await _db.Users
                .AsNoTracking()
                .Where(user => user.Id == id)
                .Select(user => new
                {
                    user.Username,
                    Roles = user.UserRoles.Select(ur => ur.Role.Name).ToList()
                })
                .SingleOrDefaultAsync(cancellationToken);

            if (actor is not null)
            {
                if (string.IsNullOrEmpty(username)) username = actor.Username;
                role ??= actor.Roles.OrderBy(name => name, StringComparer.Ordinal).FirstOrDefault();
            }
        }

        var metadata = record.Metadata is { Count: > 0 }
            ? JsonSerializer.Serialize(record.Metadata)
            : null;

        _db.AuditLogs.Add(new AuditLog
        {
            OccurredAtUtc = _dateTime.UtcNow,
            ActorUserId = actorId,
            ActorUsername = Truncate(username, 100) ?? string.Empty,
            ActorRole = Truncate(role, 64),
            Operation = Truncate(record.Operation, 80) ?? "Unknown",
            TargetType = Truncate(record.TargetType, 60) ?? "Unknown",
            TargetId = Truncate(record.TargetId, 100),
            Outcome = Truncate(record.Outcome, 16) ?? "Failed",
            Reason = Truncate(record.Reason, 300),
            CorrelationId = Truncate(_requestContext?.CorrelationId, 64),
            MetadataJson = metadata
        });

        await _db.SaveChangesAsync(cancellationToken);
    }

    private static string? Truncate(string? value, int maxLength)
    {
        if (value is null) return null;
        return value.Length <= maxLength ? value : value[..maxLength];
    }
}
