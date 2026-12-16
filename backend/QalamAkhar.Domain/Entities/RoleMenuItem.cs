namespace QalamAkhar.Domain.Entities;

/// <summary>
/// جدول واسط چند‌به‌چند میان نقش و منو با کلید اصلی ترکیبی (RoleId, MenuItemId).
/// فاقد کلید جانشین برای پرهیز از تکرار داده.
/// </summary>
public class RoleMenuItem
{
    /// <summary>شناسه نقش.</summary>
    public Guid RoleId { get; set; }

    /// <summary>شناسه منو.</summary>
    public Guid MenuItemId { get; set; }

    /// <summary>زمان تخصیص منو به نقش (UTC).</summary>
    public DateTime GrantedAt { get; set; }

    /// <summary>نقش مرتبط.</summary>
    public Role Role { get; set; } = null!;

    /// <summary>منوی مرتبط.</summary>
    public MenuItem MenuItem { get; set; } = null!;
}
