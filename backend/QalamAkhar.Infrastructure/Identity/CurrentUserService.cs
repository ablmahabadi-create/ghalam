using System.Security.Claims;
using Microsoft.AspNetCore.Http;
using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Infrastructure.Identity;

/// <summary>
/// دریافت شناسه کاربر احراز هویت‌شده از زمینه HTTP.
/// </summary>
public sealed class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    /// <inheritdoc />
    public Guid? UserId
    {
        get
        {
            var value = _httpContextAccessor.HttpContext?.User.FindFirstValue("sub");
            return Guid.TryParse(value, out var userId) ? userId : null;
        }
    }
}
