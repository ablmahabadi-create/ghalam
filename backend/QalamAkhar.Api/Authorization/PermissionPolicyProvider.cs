using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;

namespace QalamAkhar.Api.Authorization;

/// <summary>
/// تولیدکننده سیاست‌های مجوزدهی به‌صورت پویا؛ سیاست‌هایی با پیشوند
/// «Permission:» در زمان درخواست و بدون تعریف از پیش ساخته می‌شوند.
/// </summary>
public sealed class PermissionPolicyProvider : DefaultAuthorizationPolicyProvider
{
    /// <summary>پیشوند نام سیاست‌های مبتنی بر مجوز.</summary>
    public const string Prefix = "Permission:";

    /// <summary>ساخت تولیدکننده سیاست.</summary>
    public PermissionPolicyProvider(IOptions<AuthorizationOptions> options)
        : base(options)
    {
    }

    /// <inheritdoc />
    public override async Task<AuthorizationPolicy?> GetPolicyAsync(string policyName)
    {
        if (policyName.StartsWith(Prefix, StringComparison.Ordinal))
        {
            return new AuthorizationPolicyBuilder(JwtBearerDefaults.AuthenticationScheme)
                .RequireAuthenticatedUser()
                .AddRequirements(new PermissionRequirement(policyName[Prefix.Length..]))
                .Build();
        }

        return await base.GetPolicyAsync(policyName);
    }
}
