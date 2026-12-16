using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// سیاست اجرای migration و seed هنگام بالا آمدن API.
/// در محیط توسعه به‌صورت پیش‌فرض فعال است؛ در محیط‌های دیگر (از جمله Production)
/// فقط با مقدار صریح <c>Database:RunMigrationsOnStartup=true</c> اجرا می‌شود.
/// </summary>
public static class StartupDatabasePolicy
{
    public const string ConfigurationKey = "Database:RunMigrationsOnStartup";

    /// <summary>آیا migration و seed باید در این محیط اجرا شوند؟</summary>
    public static bool ShouldInitialize(IConfiguration configuration, string environmentName)
    {
        var configured = configuration.GetValue<bool?>(ConfigurationKey);
        if (configured.HasValue)
        {
            return configured.Value;
        }

        return string.Equals(environmentName, Environments.Development, StringComparison.OrdinalIgnoreCase);
    }
}
