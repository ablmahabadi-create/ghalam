using System.Text;

namespace QalamAkhar.Api.Authorization;

/// <summary>Reject the public example signing key outside development.</summary>
public static class JwtProductionKeyGuard
{
    private const string ExampleKey = "QalamAkhar__Development__Signing__Key__0123456789__CHANGE_ME_IN_PRODUCTION";

    /// <summary>Require a separately configured key of sufficient length outside development.</summary>
    public static void Validate(string? key, bool isDevelopment)
    {
        if (isDevelopment) return;
        if (string.IsNullOrWhiteSpace(key) || key.Contains(ExampleKey, StringComparison.Ordinal) || Encoding.UTF8.GetByteCount(key) < 32)
            throw new InvalidOperationException("تنظیم Jwt__SecretKey برای محیط عملیاتی لازم است: کلید محرمانهٔ جداگانه با حداقل ۳۲ بایت استفاده کنید.");
    }
}
