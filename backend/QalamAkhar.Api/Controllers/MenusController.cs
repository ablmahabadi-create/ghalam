using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Menus.DTOs;
using QalamAkhar.Application.Features.Menus.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی مدیریت منوهای ناوبری: فهرست درختی، ایجاد، ویرایش و حذف.
/// </summary>
[ApiController]
[Route("api/admin/menus")]
[HasPermission(Permissions.MenusManage)]
public sealed class MenusController : ControllerBase
{
    private readonly IMenuService _menuService;

    /// <summary>ساخت کنترلر منوها.</summary>
    public MenusController(IMenuService menuService)
    {
        _menuService = menuService;
    }

    /// <summary>درخت کامل منوها همراه با نقش‌های هر منو.</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<MenuItemDto>>>> GetAll(CancellationToken cancellationToken)
    {
        var result = await _menuService.GetMenusAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<MenuItemDto>>.Ok(result));
    }

    /// <summary>ایجاد منوی جدید.</summary>
    [HttpPost]
    public async Task<ActionResult<IApiResponse<MenuItemDto>>> Create(
        [FromBody] CreateMenuItemRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _menuService.CreateMenuAsync(request, cancellationToken);
        return Ok(ApiResponse<MenuItemDto>.Ok(result, "منو با موفقیت ایجاد شد."));
    }

    /// <summary>ویرایش کامل منو.</summary>
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<IApiResponse<MenuItemDto>>> Update(
        Guid id,
        [FromBody] UpdateMenuItemRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _menuService.UpdateMenuAsync(id, request, cancellationToken);
        return Ok(ApiResponse<MenuItemDto>.Ok(result, "منو با موفقیت ویرایش شد."));
    }

    /// <summary>حذف منو.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<IApiResponse<object?>>> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _menuService.DeleteMenuAsync(id, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "منو با موفقیت حذف شد."));
    }
}
