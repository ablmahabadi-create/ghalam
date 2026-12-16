using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Infrastructure.Identity;

/// <summary>
/// هش‌کردن رمز عبور با الگوریتم BCrypt ( work factor = 11 ).
/// </summary>
public sealed class PasswordHasher : IPasswordHasher
{
    private const int WorkFactor = 11;

    /// <inheritdoc />
    public string Hash(string password)
    {
        return BCrypt.Net.BCrypt.HashPassword(password, WorkFactor);
    }

    /// <inheritdoc />
    public bool Verify(string passwordHash, string password)
    {
        return BCrypt.Net.BCrypt.Verify(password, passwordHash);
    }
}
