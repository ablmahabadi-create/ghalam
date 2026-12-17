using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>
/// سرویس تولید توکن دسترسی JWT؛ پیاده‌سازی در لایه Infrastructure.
/// </summary>
public interface IJwtTokenService
{
    /// <summary>
    /// تولید توکن دسترسی JWT شامل نام کاربری، نقش‌ها و کلیدهای دسترسی.
    /// </summary>
    (string AccessToken, DateTime ExpiresAtUtc) CreateAccessToken(
        User user,
        IReadOnlyCollection<string> roles,
        IReadOnlyCollection<string> permissions,
        Guid sessionId);
}
