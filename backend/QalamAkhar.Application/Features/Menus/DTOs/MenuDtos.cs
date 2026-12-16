using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Menus.DTOs;

/// <summary>آیتم منو در پاسخ پنل مدیریت، همراه با نقش‌های دارای دسترسی و زیرمنوها.</summary>
public sealed record MenuItemDto(
    Guid Id,
    string Title,
    string Path,
    string? Icon,
    int SortOrder,
    Guid? ParentId,
    string? RequiredPermission,
    MenuArea Area,
    bool IsActive,
    IReadOnlyList<Guid> RoleIds,
    IReadOnlyList<MenuItemDto> Children);

/// <summary>آیتم منوی مجاز کاربر برای ساخت ناوبری پویا.</summary>
public sealed record MenuNodeDto(
    Guid Id,
    string Title,
    string Path,
    string? Icon,
    int SortOrder,
    MenuArea Area,
    IReadOnlyList<MenuNodeDto> Children);

/// <summary>درخواست ایجاد منو.</summary>
public sealed record CreateMenuItemRequest(
    string Title,
    string Path,
    string? Icon,
    int SortOrder,
    Guid? ParentId,
    string? RequiredPermission,
    MenuArea Area,
    bool IsActive);

/// <summary>درخواست ویرایش کامل منو (همه فیلدها جایگزین می‌شوند).</summary>
public sealed record UpdateMenuItemRequest(
    string Title,
    string Path,
    string? Icon,
    int SortOrder,
    Guid? ParentId,
    string? RequiredPermission,
    MenuArea Area,
    bool IsActive);

/// <summary>درخواست جایگزینی کامل مجموعه منوهای یک نقش.</summary>
public sealed record ReplaceRoleMenusRequest(IReadOnlyList<Guid> MenuItemIds);
