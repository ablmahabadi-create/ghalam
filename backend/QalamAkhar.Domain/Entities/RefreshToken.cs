namespace QalamAkhar.Domain.Entities;

/// <summary>
/// توکن بازیابی نشست (Refresh Token).
/// توکن خام هرگز ذخیره نمی‌شود؛ تنها هش SHA-256 آن نگهداری می‌گردد.
/// با هر بار استفاده، توکن باطل و با توکن جدید جایگزین می‌شود (Rotation).
/// </summary>
public class RefreshToken
{
    /// <summary>شناسه یکتای توکن.</summary>
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>شناسه کاربر مالک توکن.</summary>
    public Guid UserId { get; set; }

    /// <summary>هش SHA-256 توکن (یکتا).</summary>
    public string TokenHash { get; set; } = string.Empty;

    /// <summary>زمان انقضای توکن (UTC).</summary>
    public DateTime ExpiresAt { get; set; }

    /// <summary>زمان ایجاد توکن (UTC).</summary>
    public DateTime CreatedAt { get; set; }

    /// <summary>زمان باطل‌سازی توکن (UTC)؛ در صورت استفاده یا خروج کاربر.</summary>
    public DateTime? RevokedAt { get; set; }

    /// <summary>هش توکن جایگزین‌شده پس از چرخش.</summary>
    public string? ReplacedByTokenHash { get; set; }

    /// <summary>کاربر مالک توکن.</summary>
    public User User { get; set; } = null!;
}
