using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Auth.DTOs;
using QalamAkhar.Application.Features.Auth.Services;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی احراز هویت: ورود، تمدید نشست، خروج و اطلاعات کاربر جاری.
/// </summary>
[ApiController]
[Route("api/auth")]
public sealed class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ICurrentUserService _currentUserService;

    /// <summary>ساخت کنترلر احراز هویت.</summary>
    public AuthController(IAuthService authService, ICurrentUserService currentUserService)
    {
        _authService = authService;
        _currentUserService = currentUserService;
    }

    /// <summary>ورود با نام کاربری یا ایمیل و رمز عبور.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<IApiResponse<LoginResponse>>> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.LoginAsync(request, cancellationToken);
        return Ok(ApiResponse<LoginResponse>.Ok(result));
    }

    /// <summary>تمدید نشست با توکن بازیابی (چرخش توکن).</summary>
    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<IApiResponse<LoginResponse>>> Refresh(
        [FromBody] RefreshTokenRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _authService.RefreshAsync(request, cancellationToken);
        return Ok(ApiResponse<LoginResponse>.Ok(result));
    }

    /// <summary>خروج از نشست و باطل‌کردن توکن بازیابی.</summary>
    [HttpPost("logout")]
    [Authorize]
    public async Task<ActionResult<IApiResponse<object?>>> Logout(
        [FromBody] LogoutRequest request,
        CancellationToken cancellationToken)
    {
        var userId = _currentUserService.UserId;
        if (userId is null)
        {
            return Unauthorized(ApiResponse<object?>.Fail("نشست جاری یافت نشد."));
        }

        await _authService.LogoutAsync(request, userId.Value, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "خروج از نشست با موفقیت انجام شد."));
    }

    /// <summary>اطلاعات کامل کاربر جاری شامل نقش‌ها و کلیدهای دسترسی.</summary>
    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<IApiResponse<UserDto>>> Me(CancellationToken cancellationToken)
    {
        var userId = _currentUserService.UserId;
        if (userId is null)
        {
            return Unauthorized(ApiResponse<UserDto>.Fail("نشست جاری یافت نشد."));
        }

        var result = await _authService.GetCurrentUserAsync(userId.Value, cancellationToken);
        return Ok(ApiResponse<UserDto>.Ok(result));
    }

    /// <summary>فهرست نشست‌های کاربر جاری (بدون افشای توکن).</summary>
    [HttpGet("sessions")]
    [Authorize]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<SessionDto>>>> Sessions(CancellationToken cancellationToken)
    {
        var userId = _currentUserService.UserId;
        if (userId is null)
            return Unauthorized(ApiResponse<IReadOnlyList<SessionDto>>.Fail("نشست جاری یافت نشد."));

        var currentSessionId = GetCurrentSessionId();
        var result = await _authService.GetSessionsAsync(userId.Value, currentSessionId, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<SessionDto>>.Ok(result));
    }

    /// <summary>لغو یک نشست کاربر جاری.</summary>
    [HttpDelete("sessions/{id:guid}")]
    [Authorize]
    public async Task<ActionResult<IApiResponse<object?>>> RevokeSession(Guid id, CancellationToken cancellationToken)
    {
        var userId = _currentUserService.UserId;
        if (userId is null)
            return Unauthorized(ApiResponse<object?>.Fail("نشست جاری یافت نشد."));

        await _authService.RevokeSessionAsync(userId.Value, id, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "نشست با موفقیت لغو شد."));
    }

    private Guid? GetCurrentSessionId()
    {
        var sid = User.FindFirst("sid")?.Value;
        return Guid.TryParse(sid, out var g) ? g : null;
    }

    /// <summary>تغییر رمز کاربر جاری، از جمله تکمیل تغییر رمز اولیه.</summary>
    [HttpPost("change-password")]
    [Authorize]
    public async Task<ActionResult<IApiResponse<object?>>> ChangePassword(
        [FromBody] ChangePasswordRequest request,
        CancellationToken cancellationToken)
    {
        var userId = _currentUserService.UserId;
        if (userId is null)
            return Unauthorized(ApiResponse<object?>.Fail("نشست جاری یافت نشد."));

        await _authService.ChangePasswordAsync(userId.Value, request, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "رمز عبور با موفقیت تغییر کرد."));
    }
}
