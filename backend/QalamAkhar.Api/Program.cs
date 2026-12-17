using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using System.Net;
using Microsoft.AspNetCore.HttpOverrides;
using QalamAkhar.Application.Common.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;
using Microsoft.IdentityModel.Tokens;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Api.Middleware;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Persistence.Seeding;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

// ثبت سرویس‌های لایه‌های Application و Infrastructure
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddSingleton<LoginAttemptLimiter>();

var forwardedHeaders = builder.Configuration.GetSection("ForwardedHeaders");
if (forwardedHeaders.GetValue<bool>("Enabled"))
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.KnownProxies.Clear();
        options.KnownIPNetworks.Clear();
        foreach (var proxy in forwardedHeaders.GetSection("KnownProxies").Get<string[]>() ?? [])
            options.KnownProxies.Add(IPAddress.Parse(proxy));
        foreach (var network in forwardedHeaders.GetSection("KnownNetworks").Get<string[]>() ?? [])
            options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(network));
    });
}

// کنترلرها؛ شماره‌گذاری enum ها به‌صورت رشته‌ای برای خوانایی قرارداد API
builder.Services.AddControllers()
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// احراز هویت توکن JWT
var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()
    ?? throw new InvalidOperationException("پیکربندی «Jwt» در appsettings یافت نشد.");
JwtProductionKeyGuard.Validate(jwtOptions.SecretKey, builder.Environment.IsDevelopment());

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var subject = context.Principal?.FindFirst("sub")?.Value;
                if (!Guid.TryParse(subject, out var userId))
                {
                    context.Fail("نشست معتبر نیست.");
                    return;
                }
                var sessionValue = context.Principal?.FindFirst("sid")?.Value;
                if (!Guid.TryParse(sessionValue, out var sessionId))
                {
                    context.Fail("نشست معتبر نیست.");
                    return;
                }

                var db = context.HttpContext.RequestServices.GetRequiredService<IApplicationDbContext>();
                var dateTime = context.HttpContext.RequestServices.GetRequiredService<IDateTime>();
                var now = dateTime.UtcNow;
                var user = await db.Users
                    .AsNoTracking()
                    .IncludeIdentityGraph()
                    .SingleOrDefaultAsync(user => user.Id == userId && user.IsActive, context.HttpContext.RequestAborted);
                if (user is null)
                {
                    context.Fail("حساب کاربری غیرفعال یا حذف شده است.");
                    return;
                }

                var sessionActive = await db.RefreshTokens
                    .AsNoTracking()
                    .AnyAsync(
                        token => token.Id == sessionId
                            && token.UserId == userId
                            && token.RevokedAt == null
                            && token.ExpiresAt > now,
                        context.HttpContext.RequestAborted);
                if (!sessionActive)
                {
                    context.Fail("نشست منقضی یا باطل شده است.");
                    return;
                }

                var path = context.HttpContext.Request.Path;
                var allowedDuringForcedChange = path.Equals("/api/auth/me", StringComparison.OrdinalIgnoreCase)
                    || path.Equals("/api/auth/change-password", StringComparison.OrdinalIgnoreCase)
                    || path.Equals("/api/auth/logout", StringComparison.OrdinalIgnoreCase);
                if (user.MustChangePassword && !allowedDuringForcedChange)
                {
                    context.Fail("ابتدا باید رمز عبور اولیه را تغییر دهید.");
                    return;
                }

                // نقش‌ها و مجوزها از پایگاه داده در لحظه درخواست خوانده می‌شوند تا
                // تغییر نقش/مجوز بلافاصله بر توکن‌های دسترسی قبلی اعمال شود.
                var claims = context.Principal!.Claims
                    .Where(claim => claim.Type != "role" && claim.Type != "permission")
                    .ToList();
                claims.AddRange(user.UserRoles
                    .Select(ur => ur.Role.Name)
                    .Distinct(StringComparer.Ordinal)
                    .Select(role => new Claim("role", role)));
                claims.AddRange(user.UserRoles
                    .SelectMany(ur => ur.Role.RolePermissions)
                    .Select(rp => rp.Permission.Key)
                    .Distinct(StringComparer.Ordinal)
                    .Select(permission => new Claim("permission", permission)));
                context.Principal = new ClaimsPrincipal(new ClaimsIdentity(claims, context.Principal.Identity?.AuthenticationType));
            }
        };
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SecretKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = "unique_name",
            RoleClaimType = "role"
        };
    });

// مجوزدهی پویا مبتنی بر دسترسی (RBAC)
builder.Services.AddSingleton<IAuthorizationPolicyProvider, PermissionPolicyProvider>();
builder.Services.AddScoped<IAuthorizationHandler, PermissionAuthorizationHandler>();
builder.Services.AddAuthorization();

// اجازه دسترسی فرانت‌اندد (CORS)
var corsOrigins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? ["http://localhost:3000"];
builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins(corsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod());
});

// مستندسازی OpenAPI و رابط Scalar
builder.Services.AddOpenApi();

// ثبت لاگ درخواست‌ها برای مانیتورینگ (بدون بدنهٔ حساس)
builder.Services.AddHttpLogging(options =>
{
    options.LoggingFields = Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.RequestPath
        | Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.ResponseStatusCode
        | Microsoft.AspNetCore.HttpLogging.HttpLoggingFields.Duration;
});

var app = builder.Build();

app.UseForwardedHeaders();
app.UseHttpLogging();
app.UseMiddleware<ExceptionHandlingMiddleware>();
app.UseRouting();
app.UseCors("Frontend");
app.UseMiddleware<LoginAttemptLimitMiddleware>();
app.UseAuthentication();
app.UseMiddleware<AuditDeniedAccessMiddleware>();
app.UseAuthorization();

app.MapControllers();
app.MapOpenApi();
app.MapScalarApiReference();

// اعمال Migration ها و درج داده‌های اولیه فقط طبق سیاست محیط:
// در توسعه پیش‌فرض فعال است؛ در Production/Staging فقط با Database__RunMigrationsOnStartup=true.
if (StartupDatabasePolicy.ShouldInitialize(app.Configuration, app.Environment.EnvironmentName))
{
    using var scope = app.Services.CreateScope();
    var initializer = scope.ServiceProvider.GetRequiredService<DbInitializer>();
    await initializer.InitializeAsync();
}
else
{
    app.Logger.LogInformation(
        "مهاجرت و مقداردهی اولیهٔ پایگاه داده در محیط «{Environment}» اجرا نشد؛ برای اجرای صریح مقدار Database:RunMigrationsOnStartup=true را تنظیم کنید یا از ابزار QalamAkhar.DbTool استفاده کنید.",
        app.Environment.EnvironmentName);
}

app.Run();
