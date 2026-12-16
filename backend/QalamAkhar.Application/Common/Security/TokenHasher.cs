using System.Security.Cryptography;
using System.Text;

namespace QalamAkhar.Application.Common.Security;

/// <summary>
/// ابزار هش‌کردن و تولید توکن‌های بازیابی.
/// توکن خام تنها برای کاربر بازگردانده می‌شود و هرگز در پایگاه داده ذخیره نمی‌گردد.
/// </summary>
public static class TokenHasher
{
    /// <summary>محاسبه هش SHA-256 توکن به‌صورت رشته Hex.</summary>
    public static string Hash(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(bytes);
    }

    /// <summary>تولید توکن تصادفی امن (Base64Url از ۶۴ بایت تصادفی).</summary>
    public static string GenerateToken()
    {
        var bytes = RandomNumberGenerator.GetBytes(64);
        return Convert.ToBase64String(bytes)
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');
    }
}
