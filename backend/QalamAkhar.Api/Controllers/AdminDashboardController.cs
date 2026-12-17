using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[HasPermission(Permissions.AdminStatsView)]
public sealed class AdminDashboardController : ControllerBase
{
    private readonly IAdminService _admin;

    public AdminDashboardController(IAdminService admin)
    {
        _admin = admin;
    }

    [HttpGet("trend")]
    public async Task<ActionResult<IApiResponse<AdminTrendDto>>> GetTrend([FromQuery] int days = 7, CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetTrendAsync(days, cancellationToken);
        return Ok(ApiResponse<AdminTrendDto>.Ok(result));
    }

    [HttpGet]
    public async Task<ActionResult<IApiResponse<AdminDashboardDto>>> Get(CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetDashboardAsync(cancellationToken);
        return Ok(ApiResponse<AdminDashboardDto>.Ok(result));
    }
}