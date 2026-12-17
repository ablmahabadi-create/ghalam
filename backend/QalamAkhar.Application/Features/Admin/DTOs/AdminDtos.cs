using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Features.Admin.DTOs;

/// <summary>خلاصه مجوز سامانه.</summary>
public sealed record PermissionDto(Guid Id, string Key, string Group, string? Description);

/// <summary>خلاصه نقش همراه با کلیدهای دسترسی و منوهای تخصیص‌یافته.</summary>
public sealed record RoleDto(
    Guid Id,
    string Name,
    string? Description,
    bool IsSystemRole,
    IReadOnlyList<string> Permissions,
    IReadOnlyList<Guid> MenuIds);

/// <summary>درخواست ایجاد نقش.</summary>
public sealed record CreateRoleRequest(string Name, string? Description);

/// <summary>درخواست ویرایش نقش.</summary>
public sealed record UpdateRoleRequest(string? Name, string? Description);

/// <summary>درخواست جایگزینی کامل مجموعه مجوزهای یک نقش.</summary>
public sealed record ReplaceRolePermissionsRequest(IReadOnlyList<Guid> PermissionIds);

/// <summary>درخواست ویرایش اطلاعات کاربر (فیلدهای اختیاری).</summary>
public sealed record UpdateUserRequest(
    string? FullName,
    string? Email,
    string? Username);

/// <summary>درخواست ایجاد کاربر جدید.</summary>
public sealed record CreateUserRequest(
    string Username,
    string Email,
    string Password,
    string FullName,
    IReadOnlyList<Guid>? RoleIds);

/// <summary>درخواست تغییر وضعیت فعال/غیرفعال کاربر.</summary>
public sealed record UpdateUserStatusRequest(bool IsActive);

/// <summary>درخواست جایگزینی کامل نقش‌های یک کاربر.</summary>
public sealed record ReplaceUserRolesRequest(IReadOnlyList<Guid> RoleIds);

/// <summary>نگاشت موجودیت نقش به DTO.</summary>
public static class RoleDtoMapper
{
    /// <summary>ساخت DTO نقش از موجودیت (نیازمند بارگذاری RolePermissions و RoleMenuItems).</summary>
    public static RoleDto ToDto(Role role) => new(
        role.Id,
        role.Name,
        role.Description,
        role.IsSystemRole,
        role.RolePermissions
            .Select(rp => rp.Permission.Key)
            .Distinct()
            .OrderBy(k => k, StringComparer.Ordinal)
            .ToList(),
        role.RoleMenuItems
            .Select(rm => rm.MenuItemId)
            .Distinct()
            .OrderBy(id => id)
            .ToList());
}
