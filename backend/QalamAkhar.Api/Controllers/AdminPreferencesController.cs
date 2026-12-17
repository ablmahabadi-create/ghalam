using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی ترجیحات اختصاصی مدیر (ستون‌ها، چیدمان، فیلترهای مجاز).
/// هر حساب فقط ردیف خودش را می‌خواند/می‌نویسد.
/// </summary>
[ApiController]
[Route("api/admin/preferences")]
[HasPermission(Permissions.AdminAccess)]
public sealed class AdminPreferencesController : ControllerBase
{
    private readonly IAdminPreferenceService _prefs;
    private readonly ICurrentUserService _currentUser;

    public AdminPreferencesController(IAdminPreferenceService prefs, ICurrentUserService currentUser)
    {
        _prefs = prefs;
        _currentUser = currentUser;
    }

    /// <summary>خواندن ترجیحات جاری (در صورت نبود، «{}»).</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<string>>> Get(CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is not Guid uid) return Unauthorized();
        var json = await _prefs.GetAsync(uid, cancellationToken);
        return Ok(ApiResponse<string>.Ok(json));
    }

    /// <summary>ذخیرهٔ ترجیحات جاری (JSON).</summary>
    [HttpPut]
    public async Task<ActionResult<IApiResponse<object>>> Save(
        [FromBody] SavePreferenceRequest request,
        CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is not Guid uid) return Unauthorized();
        await _prefs.SaveAsync(uid, request.PreferencesJson ?? "{}", cancellationToken);
        return Ok(ApiResponse<object>.Ok(new { }, "ترجیحات ذخیره شد."));
    }

    /// <summary>بازنشانی (پاک‌کردن) ترجیحات شخصی.</summary>
    [HttpDelete]
    public async Task<ActionResult<IApiResponse<object>>> Reset(CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is not Guid uid) return Unauthorized();
        await _prefs.ResetAsync(uid, cancellationToken);
        return Ok(ApiResponse<object>.Ok(new { }, "ترجیحات بازنشانی شد."));
    }
}

/// <summary>درخواست ذخیرهٔ ترجیحات.</summary>
public sealed class SavePreferenceRequest
{
    public string? PreferencesJson { get; set; }
}
