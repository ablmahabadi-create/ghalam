using System.Threading;
using System.Threading.Tasks;

namespace QalamAkhar.Application.Features.Admin.Services;

/// <summary>
/// سرویس ترجیحات اختصاصی مدیر. هر حساب فقط ردیف خودش را می‌خواند/می‌نویسد.
/// </summary>
public interface IAdminPreferenceService
{
    /// <summary>خواندن JSON ترجیحات کاربر (در صورت نبود، «{}»).</summary>
    Task<string> GetAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>ذخیره/به‌روزرسانی JSON ترجیحات کاربر.</summary>
    Task SaveAsync(Guid userId, string preferencesJson, CancellationToken cancellationToken = default);

    /// <summary>بازنشانی (پاک‌کردن) ترجیحات شخصی کاربر.</summary>
    Task ResetAsync(Guid userId, CancellationToken cancellationToken = default);
}
