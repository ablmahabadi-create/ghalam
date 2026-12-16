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
        // هرگز به بانک پیش‌فرض localhost:5432 وصل نمی‌شویم. اگر متغیر محیطی تنظیم نشده باشد،
        // رشته اتصال به یک بانک غیرموجود اشاره می‌کند تا فرمان‌های مدل بدون تماس با بانک کار کنند
        // و هر فرمان متصل به بانک بی‌درنگ شکست بخورد.
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__Default")
            ?? "Host=127.0.0.1;Port=5432;Database=__qalam_design_time_set_ConnectionStrings__Default__;Username=postgres;Timeout=3";
        var optionsBuilder = new DbContextOptionsBuilder<AppDbContext>();
        optionsBuilder.UseNpgsql(connectionString);

        return new AppDbContext(optionsBuilder.Options);
    }
}
