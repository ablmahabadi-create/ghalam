using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// مجوز (دسترسی) اتمیک سامانه؛ واحد بنیادین کنترل دسترسی پویا.
/// هر مجوز متعلق به یک گروه برای نمایش سازمان‌یافته در پنل مدیریت است.
/// </summary>
public class Permission : BaseEntity
{
    /// <summary>کلید یکتای مجوز (مانند Users.Manage).</summary>
    public string Key { get; set; } = string.Empty;

    /// <summary>گروه مجوز (مانند Administration).</summary>
    public string Group { get; set; } = string.Empty;

    /// <summary>توضیح اختیاری مجوز.</summary>
    public string? Description { get; set; }

    /// <summary>پیوند مجوز به نقش‌ها.</summary>
    public ICollection<RolePermission> RolePermissions { get; set; } = new List<RolePermission>();
}
