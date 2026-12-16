namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>
/// سرویس هش‌کردن رمز عبور؛ پیاده‌سازی در لایه Infrastructure (BCrypt).
/// </summary>
public interface IPasswordHasher
{
    /// <summary>تولید هش امن از رمز عبور خام.</summary>
    string Hash(string password);

    /// <summary>بررسی صحت رمز عبور در برابر هش ذخیره‌شده.</summary>
    bool Verify(string passwordHash, string password);
}
