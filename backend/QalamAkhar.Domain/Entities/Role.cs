using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// نقش کاربری؛ مجوزها از طریق جدول واسط <see cref="RolePermission"/> به نقش‌ها متصل می‌شوند.
/// نقش‌های سیستمی (<see cref="IsSystemRole"/>) قابل حذف یا تغییر دسترسی نیستند.
/// </summary>
public class Role : AuditableEntity
{
    /// <summary>نام یکتای نقش.</summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>توضیح اختیاری نقش.</summary>
    public string? Description { get; set; }

    /// <summary>آیا نقش سیستمی است (مانند نقش مدیر سامانه).</summary>
    public bool IsSystemRole { get; set; }

    /// <summary>پیوند نقش به کاربران.</summary>
    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();

    /// <summary>پیوند نقش به مجوزها.</summary>
    public ICollection<RolePermission> RolePermissions { get; set; } = new List<RolePermission>();

    /// <summary>پیوند نقش به منوهای ناوبری.</summary>
    public ICollection<RoleMenuItem> RoleMenuItems { get; set; } = new List<RoleMenuItem>();
}
