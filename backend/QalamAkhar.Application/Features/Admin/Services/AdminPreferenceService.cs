using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Features.Admin.Services;

/// <summary>
/// پیاده‌سازی ترجیحات اختصاصی مدیر. شناسه کاربر از نشست گرفته می‌شود،
/// نه از ورودی؛ بنابراین نشت بین حساب‌ها ممکن نیست.
/// </summary>
public sealed class AdminPreferenceService : IAdminPreferenceService
{
    private readonly IApplicationDbContext _db;

    public AdminPreferenceService(IApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<string> GetAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var pref = await _db.AdminPreferences
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        return pref?.PreferencesJson ?? "{}";
    }

    public async Task SaveAsync(Guid userId, string preferencesJson, CancellationToken cancellationToken = default)
    {
        // اعتبارسنجی JSON (در صورت نامعتبر، خطا).
        using var _ = JsonDocument.Parse(string.IsNullOrWhiteSpace(preferencesJson) ? "{}" : preferencesJson);

        var existing = await _db.AdminPreferences
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (existing is null)
        {
            _db.AdminPreferences.Add(new AdminPreference
            {
                UserId = userId,
                PreferencesJson = preferencesJson,
                UpdatedAtUtc = DateTime.UtcNow,
            });
        }
        else
        {
            existing.PreferencesJson = preferencesJson;
            existing.UpdatedAtUtc = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    public async Task ResetAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var existing = await _db.AdminPreferences
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (existing is not null)
        {
            _db.AdminPreferences.Remove(existing);
            await _db.SaveChangesAsync(cancellationToken);
        }
    }
}
