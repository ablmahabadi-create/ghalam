using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Domain.Enums;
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

    /// <summary>دریافت جزئیات یک کاربر.</summary>
    Task<UserDto> GetUserAsync(Guid userId, CancellationToken cancellationToken = default);

    /// <summary>ویرایش اطلاعات کاربر (نام، ایمیل، نام کاربری).</summary>
    Task<UserDto> UpdateUserAsync(Guid userId, UpdateUserRequest request, CancellationToken cancellationToken = default);

    /// <summary>خلاصهٔ کتاب‌های متعلق به کاربر (مالکیت).</summary>
    Task<IReadOnlyList<QalamAkhar.Application.Features.Books.DTOs.BookSummaryDto>> GetUserBooksAsync(Guid userId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<QalamAkhar.Application.Features.Books.DTOs.AdminBookListItemDto>> GetAdminBooksAsync(
        string? search = null,
        BookStatus? status = null,
        Guid? ownerId = null,
        bool trash = false,
        CancellationToken cancellationToken = default);

    Task<QalamAkhar.Application.Features.Books.DTOs.AdminBookDetailDto> GetAdminBookAsync(Guid bookId, CancellationToken cancellationToken = default);

    Task RetryBookProcessingAsync(Guid bookId, CancellationToken cancellationToken = default);

    Task TrashBookAsync(Guid bookId, CancellationToken cancellationToken = default);
    Task RestoreBookAsync(Guid bookId, CancellationToken cancellationToken = default);

    Task<IReadOnlyList<QalamAkhar.Application.Features.Books.DTOs.AdminBookHealthIssueDto>> GetBooksHealthAsync(CancellationToken cancellationToken = default);

    Task<AdminDashboardDto> GetDashboardAsync(CancellationToken cancellationToken = default);
    Task<AdminTrendDto> GetTrendAsync(int days, CancellationToken cancellationToken = default);

    Task<PrintDefaultDto?> GetPrintDefaultAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PrintDefaultDto>> GetPrintDefaultHistoryAsync(CancellationToken cancellationToken = default);
    Task<PrintDefaultDto> SavePrintDefaultAsync(SavePrintDefaultRequest request, CancellationToken cancellationToken = default);
    Task ResetPrintDefaultAsync(CancellationToken cancellationToken = default);

    /// <summary>ایجاد کاربر جدید با نقش‌های اختیاری.</summary>
    Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken = default);

    /// <summary>فعال یا غیرفعال‌کردن حساب کاربری.</summary>
    Task<UserDto> UpdateUserStatusAsync(Guid userId, UpdateUserStatusRequest request, CancellationToken cancellationToken = default);

    /// <summary>جایگزینی کامل نقش‌های یک کاربر.</summary>
    Task<UserDto> ReplaceUserRolesAsync(Guid userId, ReplaceUserRolesRequest request, CancellationToken cancellationToken = default);
}
