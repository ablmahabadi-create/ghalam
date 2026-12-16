namespace QalamAkhar.Domain.Entities;

/// <summary>
/// جدول واسط چند‌به‌چند میان کاربر و نقش با کلید اصلی ترکیبی (UserId, RoleId).
/// فاقد کلید جانشین برای پرهیز از تکرار داده.
/// </summary>
public class UserRole
{
    /// <summary>شناسه کاربر.</summary>
    public Guid UserId { get; set; }

    /// <summary>شناسه نقش.</summary>
    public Guid RoleId { get; set; }

    /// <summary>زمان اختصاص نقش به کاربر (UTC).</summary>
    public DateTime AssignedAt { get; set; }

    /// <summary>کاربر مرتبط.</summary>
    public User User { get; set; } = null!;

    /// <summary>نقش مرتبط.</summary>
    public Role Role { get; set; } = null!;
}
