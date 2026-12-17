using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Auth.DTOs;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی مدیریت کاربران: فهرست، ایجاد، تغییر وضعیت و تخصیص نقش.
/// </summary>
[ApiController]
[Route("api/admin/users")]
[HasPermission(Permissions.UsersManage)]
public sealed class UsersController : ControllerBase
{
    private readonly IAdminService _adminService;

    /// <summary>ساخت کنترلر کاربران.</summary>
    public UsersController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    /// <summary>فهرست همه کاربران همراه با نقش‌ها و مجوزها.</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<UserDto>>>> GetAll(CancellationToken cancellationToken)
    {
        var result = await _adminService.GetUsersAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<UserDto>>.Ok(result));
    }

    /// <summary>جزئیات یک کاربر.</summary>
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<IApiResponse<UserDto>>> GetById(Guid id, CancellationToken cancellationToken)
    {
        var result = await _adminService.GetUserAsync(id, cancellationToken);
        return Ok(ApiResponse<UserDto>.Ok(result));
    }

    /// <summary>ویرایش اطلاعات کاربر (نام، ایمیل، نام کاربری).</summary>
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<IApiResponse<UserDto>>> Update(
        Guid id,
        [FromBody] UpdateUserRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.UpdateUserAsync(id, request, cancellationToken);
        return Ok(ApiResponse<UserDto>.Ok(result, "کاربر با موفقیت به‌روزرسانی شد."));
    }

    /// <summary>خلاصهٔ کتاب‌های متعلق به کاربر.</summary>
    [HttpGet("{id:guid}/books")]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<BookSummaryDto>>>> GetBooks(Guid id, CancellationToken cancellationToken)
    {
        var result = await _adminService.GetUserBooksAsync(id, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<BookSummaryDto>>.Ok(result));
    }

    /// <summary>ایجاد کاربر جدید با نقش‌های اختیاری.</summary>
    [HttpPost]
    public async Task<ActionResult<IApiResponse<UserDto>>> Create(
        [FromBody] CreateUserRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.CreateUserAsync(request, cancellationToken);
        return Ok(ApiResponse<UserDto>.Ok(result, "کاربر با موفقیت ایجاد شد."));
    }

    /// <summary>فعال یا غیرفعال‌کردن حساب کاربری.</summary>
    [HttpPut("{id:guid}/status")]
    public async Task<ActionResult<IApiResponse<UserDto>>> UpdateStatus(
        Guid id,
        [FromBody] UpdateUserStatusRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.UpdateUserStatusAsync(id, request, cancellationToken);
        return Ok(ApiResponse<UserDto>.Ok(result, "وضعیت کاربر با موفقیت تغییر کرد."));
    }

    /// <summary>جایگزینی کامل نقش‌های کاربر.</summary>
    [HttpPut("{id:guid}/roles")]
    public async Task<ActionResult<IApiResponse<UserDto>>> ReplaceRoles(
        Guid id,
        [FromBody] ReplaceUserRolesRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _adminService.ReplaceUserRolesAsync(id, request, cancellationToken);
        return Ok(ApiResponse<UserDto>.Ok(result, "نقش‌های کاربر با موفقیت به‌روزرسانی شد."));
    }
}
