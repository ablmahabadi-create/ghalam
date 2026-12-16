using QalamAkhar.Application.Features.Menus.DTOs;

namespace QalamAkhar.Application.Features.Menus.Services;

/// <summary>
/// سرویس مدیریت منوهای ناوبری و تخصیص آن‌ها به نقش‌ها.
/// دسترسی به عملیات این سرویس در لایه Api با ویژگی HasPermission کنترل می‌شود.
/// </summary>
public interface IMenuService
{
    /// <summary>درخت کامل منوها (شامل غیرفعال‌ها) همراه با نقش‌های هر منو.</summary>
    Task<IReadOnlyList<MenuItemDto>> GetMenusAsync(CancellationToken cancellationToken = default);

    /// <summary>ایجاد منوی جدید.</summary>
    Task<MenuItemDto> CreateMenuAsync(CreateMenuItemRequest request, CancellationToken cancellationToken = default);

    /// <summary>ویرایش کامل منو.</summary>
    Task<MenuItemDto> UpdateMenuAsync(Guid menuId, UpdateMenuItemRequest request, CancellationToken cancellationToken = default);

    /// <summary>حذف منو (تنها منوهای بدون زیرمنو).</summary>
    Task DeleteMenuAsync(Guid menuId, CancellationToken cancellationToken = default);

    /// <summary>جایگزینی کامل مجموعه منوهای یک نقش غیرسیستمی.</summary>
    Task ReplaceRoleMenusAsync(Guid roleId, ReplaceRoleMenusRequest request, CancellationToken cancellationToken = default);
}
