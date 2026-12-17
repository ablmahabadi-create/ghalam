using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

[ApiController]
[Route("api/admin/print-defaults")]
public sealed class AdminPrintDefaultsController : ControllerBase
{
    private readonly IAdminService _admin;

    public AdminPrintDefaultsController(IAdminService admin)
    {
        _admin = admin;
    }

    [HttpGet]
    [HasPermission(Permissions.SettingsView)]
    public async Task<ActionResult<IApiResponse<PrintDefaultDto?>>> Get(CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetPrintDefaultAsync(cancellationToken);
        return Ok(ApiResponse<PrintDefaultDto?>.Ok(result));
    }

    [HttpGet("history")]
    [HasPermission(Permissions.SettingsView)]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<PrintDefaultDto>>>> History(CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetPrintDefaultHistoryAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<PrintDefaultDto>>.Ok(result));
    }

    [HttpPut]
    [HasPermission(Permissions.SettingsManage)]
    public async Task<ActionResult<IApiResponse<PrintDefaultDto>>> Save([FromBody] SavePrintDefaultRequest request, CancellationToken cancellationToken = default)
    {
        var result = await _admin.SavePrintDefaultAsync(request, cancellationToken);
        return Ok(ApiResponse<PrintDefaultDto>.Ok(result, "پیش‌فرض چاپ ذخیره شد."));
    }

    [HttpPost("reset")]
    [HasPermission(Permissions.SettingsManage)]
    public async Task<ActionResult<IApiResponse<object?>>> Reset(CancellationToken cancellationToken = default)
    {
        await _admin.ResetPrintDefaultAsync(cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "پیش‌فرض چاپ بازنشانی شد."));
    }
}