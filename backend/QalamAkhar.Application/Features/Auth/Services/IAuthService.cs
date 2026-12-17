using QalamAkhar.Application.Features.Auth.DTOs;

namespace QalamAkhar.Application.Features.Auth.Services;

/// <summary>
/// سرویس احراز هویت: ورود، تمدید نشست، خروج و دریافت اطلاعات کاربر جاری.
/// </summary>
public interface IAuthService
{
    /// <summary>ورود با نام کاربری/ایمیل و رمز عبور؛ صادرکردن توکن دسترسی و توکن بازیابی.</summary>
    Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);

    /// <summary>تمدید نشست با چرخش توکن بازیابی.</summary>
    Task<LoginResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default);

    /// <summary>خروج از نشست و باطل‌کردن توکن بازیابی.</summary>
    Task LogoutAsync(LogoutRequest request, Guid currentUserId, CancellationToken cancellationToken = default);

    /// <summary>دریافت اطلاعات کامل کاربر جاری شامل نقش‌ها و مجوزها.</summary>
    Task<UserDto> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>تغییر رمز کاربر جاری و برداشتن الزام تغییر رمز اولیه.</summary>
    Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken cancellationToken = default);

    /// <summary>فهرست نشست‌های کاربر (بدون افشای توکن).</summary>
    Task<IReadOnlyList<SessionDto>> GetSessionsAsync(Guid userId, Guid? currentSessionId, CancellationToken cancellationToken = default);

    /// <summary>لغو یک نشست کاربر.</summary>
    Task RevokeSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default);
}
