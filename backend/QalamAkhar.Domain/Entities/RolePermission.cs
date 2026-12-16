namespace QalamAkhar.Domain.Entities;

/// <summary>
/// جدول واسط چند‌به‌چند میان نقش و مجوز با کلید اصلی ترکیبی (RoleId, PermissionId).
/// فاقد کلید جانشین برای پرهیز از تکرار داده.
/// </summary>
public class RolePermission
{
    /// <summary>شناسه نقش.</summary>
    public Guid RoleId { get; set; }

    /// <summary>شناسه مجوز.</summary>
    public Guid PermissionId { get; set; }

    /// <summary>زمان اعطای مجوز به نقش (UTC).</summary>
    public DateTime GrantedAt { get; set; }

    /// <summary>نقش مرتبط.</summary>
    public Role Role { get; set; } = null!;

    /// <summary>مجوز مرتبط.</summary>
    public Permission Permission { get; set; } = null!;
}
