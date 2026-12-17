using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Infrastructure.BackgroundProcessing;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Infrastructure.Persistence.Seeding;
using QalamAkhar.Infrastructure.Storage;

namespace QalamAkhar.Infrastructure;

/// <summary>
/// ثبت سرویس‌های لایه Infrastructure در ظرف تزریق وابستگی.
/// </summary>
public static class DependencyInjection
{
    /// <summary>افزودن پایگاه داده، سرویس‌های امنیتی و مقداردهی اولیه.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(configuration.GetConnectionString("Default")));

        services.AddScoped<IApplicationDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.AddTransient<IDateTime, DateTimeService>();
        services.AddTransient<IPasswordHasher, PasswordHasher>();
        services.AddTransient<IJwtTokenService, JwtTokenService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IRequestContext, RequestContext>();
        services.AddScoped<IAuditLogService, AuditLogService>();
        services.AddSingleton<IDocxProcessor, DocxDocumentProcessor>();

        // خط پردازش کتاب: صف، چانک‌بند، خروجی، ذخیره‌سازی، پروف‌ریدرها و کارگر پس‌زمینه.
        services.Configure<ChunkingOptions>(configuration.GetSection(ChunkingOptions.SectionName));
        services.AddSingleton<IPersianTextNormalizer, PersianTextNormalizer>();
        services.AddSingleton<BookProcessingChannel>();
        services.AddSingleton<IBookChunker, DocxBookChunker>();
        services.AddSingleton<IBookExporter, DocxBookExporter>();
        services.AddSingleton<IBookFileStorage, LocalBookFileStorage>();
        services.AddHostedService<BookProcessingWorker>();

        services.AddHttpContextAccessor();

        services.Configure<AuthOptions>(configuration.GetSection(AuthOptions.SectionName));
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.Configure<AdminSeedOptions>(configuration.GetSection(AdminSeedOptions.SectionName));

        services.AddTransient<DbInitializer>();

        return services;
    }
}
