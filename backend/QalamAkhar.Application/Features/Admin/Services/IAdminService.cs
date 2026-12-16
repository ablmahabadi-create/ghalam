using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Auth.DTOs;

namespace QalamAkhar.Application.Features.Admin.Services;

/// <summary>
/// سرویس مدیریت سامانه: مجوزها، نقش‌ها و کاربران.
/// دسترسی به عملیات این سرویس در لایه Api با ویژگی HasPermission کنترل می‌شود.
/// </summary>
public interface IAdminService
{
    /// <summary>فهرست همه مجوزهای سامانه بر اساس گروه.</summary>
    Task<IReadOnlyList<PermissionDto>> GetPermissionsAsync(CancellationToken cancellationToken = default);

    /// <summary>فهرست همه نقش‌ها همراه با مجوزها.</summary>
    Task<IReadOnlyList<RoleDto>> GetRolesAsync(CancellationToken cancellationToken = default);

    /// <summary>ایجاد نقش جدید.</summary>
    Task<RoleDto> CreateRoleAsync(CreateRoleRequest request, CancellationToken cancellationToken = default);

    /// <summary>ویرایش نام و توضیح نقش.</summary>
    Task<RoleDto> UpdateRoleAsync(Guid roleId, UpdateRoleRequest request, CancellationToken cancellationToken = default);

    /// <summary>حذف نقش غیرسیستمی.</summary>
    Task DeleteRoleAsync(Guid roleId, CancellationToken cancellationToken = default);

    /// <summary>جایگزینی کامل مجموعه مجوزهای یک نقش.</summary>
    Task<RoleDto> ReplaceRolePermissionsAsync(Guid roleId, ReplaceRolePermissionsRequest request, CancellationToken cancellationToken = default);

    /// <summary>فهرست همه کاربران همراه با نقش‌ها و مجوزها.</summary>
    Task<IReadOnlyList<UserDto>> GetUsersAsync(CancellationToken cancellationToken = default);

    /// <summary>ایجاد کاربر جدید با نقش‌های اختیاری.</summary>
    Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken = default);

    /// <summary>فعال یا غیرفعال‌کردن حساب کاربری.</summary>
    Task<UserDto> UpdateUserStatusAsync(Guid userId, UpdateUserStatusRequest request, CancellationToken cancellationToken = default);

    /// <summary>جایگزینی کامل نقش‌های یک کاربر.</summary>
    Task<UserDto> ReplaceUserRolesAsync(Guid userId, ReplaceUserRolesRequest request, CancellationToken cancellationToken = default);
}
