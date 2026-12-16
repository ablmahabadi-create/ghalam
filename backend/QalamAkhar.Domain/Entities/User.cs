using QalamAkhar.Domain.Common;

namespace QalamAkhar.Domain.Entities;

/// <summary>
/// کاربر سامانه؛ تنها شامل فیلدهای هویتی نرمال‌سازی‌شده.
/// نقش‌ها از طریق جدول واسط <see cref="UserRole"/> اختصاص می‌یابند (نرمال‌سازی کامل، بدون تکرار داده).
/// </summary>
public class User : AuditableEntity
{
    /// <summary>نام کاربری یکتا.</summary>
    public string Username { get; set; } = string.Empty;

    /// <summary>نشانی ایمیل یکتا.</summary>
    public string Email { get; set; } = string.Empty;

    /// <summary>هش رمز عبور (هرگز رمز خام ذخیره نمی‌شود).</summary>
    public string PasswordHash { get; set; } = string.Empty;

    /// <summary>نام کامل نمایشی کاربر.</summary>
    public string FullName { get; set; } = string.Empty;

    /// <summary>فعال بودن حساب کاربری.</summary>
    public bool IsActive { get; set; } = true;

    /// <summary>الزام کاربر به تغییر رمز اولیه پیش از استفاده از سایر قابلیت‌ها.</summary>
    public bool MustChangePassword { get; set; }

    /// <summary>پیوند کاربر به نقش‌ها.</summary>
    public ICollection<UserRole> UserRoles { get; set; } = new List<UserRole>();

    /// <summary>توکن‌های بازیابی صادرشده برای کاربر.</summary>
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
}
