namespace QalamAkhar.Application.Common.Options;

/// <summary>
/// گزینه‌های رفتار احراز هویت (طول عمر توکن‌ها).
/// </summary>
public sealed class AuthOptions
{
    public const string SectionName = "Auth";

    /// <summary>طول عمر توکن دسترسی بر حسب دقیقه.</summary>
    public int AccessTokenMinutes { get; set; } = 15;

    /// <summary>طول عمر توکن بازیابی بر حسب روز.</summary>
    public int RefreshTokenDays { get; set; } = 7;
}

/// <summary>
/// گزینه‌های امضای توکن JWT.
/// </summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>صادرکننده توکن.</summary>
    public string Issuer { get; set; } = "QalamAkhar.Api";

    /// <summary>مخاطب توکن.</summary>
    public string Audience { get; set; } = "QalamAkhar.Client";

    /// <summary>کلید امضا (حداقل ۳۲ کاراکتر).</summary>
    public string SecretKey { get; set; } = string.Empty;

    /// <summary>طول عمر توکن دسترسی بر حسب دقیقه.</summary>
    public int AccessTokenMinutes { get; set; } = 15;
}
