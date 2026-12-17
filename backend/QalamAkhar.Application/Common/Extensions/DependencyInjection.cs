using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Application.Features.Auth.Services;
using QalamAkhar.Application.Features.Auth.Validators;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Application.Features.Menus.Services;

namespace QalamAkhar.Application.Common.Extensions;

/// <summary>
/// ثبت سرویس‌های لایه Application در ظرف تزریق وابستگی.
/// </summary>
public static class DependencyInjection
{
    /// <summary>افزودن سرویس‌های Application و اعتبارسنج‌های FluentValidation.</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAdminService, AdminService>();
        services.AddScoped<IAdminPreferenceService, AdminPreferenceService>();
        services.AddScoped<IAuditQueryService, AuditQueryService>();
        services.AddScoped<IMenuService, MenuService>();

        services.AddScoped<IBookService, BookService>();
        services.AddScoped<IChapterService, ChapterService>();

        services.AddValidatorsFromAssemblyContaining<LoginRequestValidator>();

        return services;
    }
}
