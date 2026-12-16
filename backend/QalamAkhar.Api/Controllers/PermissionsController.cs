using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی مدیریت مجوزهای سامانه.
/// </summary>
[ApiController]
[Route("api/admin/permissions")]
[HasPermission(Permissions.RolesManage)]
public sealed class PermissionsController : ControllerBase
{
    private readonly IAdminService _adminService;

    /// <summary>ساخت کنترلر مجوزها.</summary>
    public PermissionsController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    /// <summary>فهرست همه مجوزهای سامانه به‌صورت گروه‌بندی‌شده.</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<PermissionDto>>>> GetAll(CancellationToken cancellationToken)
    {
        var result = await _adminService.GetPermissionsAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<PermissionDto>>.Ok(result));
    }
}
