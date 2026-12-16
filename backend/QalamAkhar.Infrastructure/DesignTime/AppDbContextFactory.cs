using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Infrastructure.DesignTime;

/// <summary>
/// کارخانه ایجاد AppDbContext برای ابزار dotnet-ef در زمان طراحی (بدون نیاز به اجرای Api).
/// رشته اتصال واقعی هنگام اجرای برنامه از appsettings خوانده می‌شود.
/// </summary>
public sealed class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    /// <inheritdoc />
    public AppDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<AppDbContext>();
        optionsBuilder.UseNpgsql("Host=localhost;Port=5432;Database=qalamakhar;Username=postgres;Password=postgres");

        return new AppDbContext(optionsBuilder.Options);
    }
}
