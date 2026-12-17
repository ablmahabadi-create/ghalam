using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Application.Common.Security;
using QalamAkhar.Application.Features.Auth.DTOs;
using QalamAkhar.Application.Features.Menus.Services;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Auth.Services;

/// <summary>
/// پیاده‌سازی سرویس احراز هویت با توکن دسترسی JWT و توکن بازیابی چرخشی.
/// </summary>
public sealed class AuthService : IAuthService
{
    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IDateTime _dateTime;
    private readonly AuthOptions _authOptions;
    private readonly IValidator<LoginRequest> _loginValidator;
    private readonly IValidator<RefreshTokenRequest> _refreshValidator;
    private readonly IValidator<LogoutRequest> _logoutValidator;
    private readonly IAuditLogService? _auditLog;

    public AuthService(
        IApplicationDbContext db,
        IPasswordHasher passwordHasher,
        IJwtTokenService jwtTokenService,
        IDateTime dateTime,
        IOptions<AuthOptions> authOptions,
        IValidator<LoginRequest> loginValidator,
        IValidator<RefreshTokenRequest> refreshValidator,
        IValidator<LogoutRequest> logoutValidator,
        IAuditLogService? auditLog = null)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
        _dateTime = dateTime;
        _authOptions = authOptions.Value;
        _loginValidator = loginValidator;
        _refreshValidator = refreshValidator;
        _logoutValidator = logoutValidator;
        _auditLog = auditLog;
    }

    /// <inheritdoc />
    public async Task<LoginResponse> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        await _loginValidator.ValidateAndThrowAsync(request, cancellationToken);

        var now = _dateTime.UtcNow;
        var identity = request.UsernameOrEmail.ToLowerInvariant();

        var user = await _db.Users
            .IncludeIdentityGraph()
            .SingleOrDefaultAsync(u =>
                u.Username.ToLower() == identity ||
                u.Email.ToLower() == identity,
                cancellationToken);

        if (user is null || !user.IsActive || !_passwordHasher.Verify(user.PasswordHash, request.Password))
        {
            await TryAuditAsync(new AuditLogRecord(
                AuditOperations.AuthLogin,
                "User",
                null,
                AuditOutcomes.Denied,
                user is not null && !user.IsActive ? "حساب غیرفعال است" : "نام کاربری یا رمز نادرست است",
                ActorUserId: null,
                ActorUsername: user?.Username ?? identity), cancellationToken);
            throw new UnauthorizedAccessException("نام کاربری یا رمز عبور نادرست است.");
        }

        return await IssueTokensAsync(user, now, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<LoginResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default)
    {
        await _refreshValidator.ValidateAndThrowAsync(request, cancellationToken);

        var now = _dateTime.UtcNow;
        var tokenHash = TokenHasher.Hash(request.RefreshToken);

        var storedToken = await _db.RefreshTokens
            .Include(t => t.User)
                .ThenInclude(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                        .ThenInclude(r => r.RolePermissions)
                            .ThenInclude(rp => rp.Permission)
            .Include(t => t.User)
                .ThenInclude(u => u.UserRoles)
                    .ThenInclude(ur => ur.Role)
                        .ThenInclude(r => r.RoleMenuItems)
                            .ThenInclude(rm => rm.MenuItem)
            .SingleOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);

        if (storedToken is null)
        {
            throw new UnauthorizedAccessException("توکن بازیابی نامعتبر است.");
        }

        if (storedToken.RevokedAt is not null)
        {
            throw new UnauthorizedAccessException("توکن بازیابی باطل شده است.");
        }

        if (storedToken.ExpiresAt <= now)
        {
            throw new UnauthorizedAccessException("توکن بازیابی منقضی شده است.");
        }

        if (!storedToken.User.IsActive)
        {
            throw new UnauthorizedAccessException("حساب کاربری غیرفعال است.");
        }

        var newRefreshToken = TokenHasher.GenerateToken();
        storedToken.RevokedAt = now;
        storedToken.ReplacedByTokenHash = TokenHasher.Hash(newRefreshToken);
        var newStoredToken = CreateRefreshToken(storedToken.UserId, TokenHasher.Hash(newRefreshToken), now);
        _db.RefreshTokens.Add(newStoredToken);

        return await BuildLoginResponseAsync(storedToken.User, newRefreshToken, newStoredToken.Id, now, cancellationToken);
    }

    /// <inheritdoc />
    public async Task LogoutAsync(LogoutRequest request, Guid currentUserId, CancellationToken cancellationToken = default)
    {
        await _logoutValidator.ValidateAndThrowAsync(request, cancellationToken);

        var tokenHash = TokenHasher.Hash(request.RefreshToken);
        var storedToken = await _db.RefreshTokens
            .SingleOrDefaultAsync(t => t.TokenHash == tokenHash, cancellationToken);

        // خروج تکراری یا توکن ناموجود: بی‌اثر و موفق (Idempotent).
        if (storedToken is null || storedToken.RevokedAt is not null)
        {
            return;
        }

        if (storedToken.UserId != currentUserId)
        {
            throw new UnauthorizedAccessException("توکن بازیابی به نشست جاری تعلق ندارد.");
        }

        storedToken.RevokedAt = _dateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserDto> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users
            .IncludeIdentityGraph()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null)
        {
            throw new UnauthorizedAccessException("کاربر احراز هویت‌شده یافت نشد.");
        }

        return MapUser(user);
    }

    public async Task<IReadOnlyList<SessionDto>> GetSessionsAsync(Guid userId, Guid? currentSessionId, CancellationToken cancellationToken = default)
    {
        var tokens = await _db.RefreshTokens
            .AsNoTracking()
            .Where(t => t.UserId == userId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(cancellationToken);

        return tokens.Select(t => new SessionDto(
            t.Id,
            t.CreatedAt,
            t.ExpiresAt,
            t.RevokedAt,
            currentSessionId.HasValue && t.Id == currentSessionId.Value)).ToList();
    }

    public async Task RevokeSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken = default)
    {
        var token = await _db.RefreshTokens
            .SingleOrDefaultAsync(t => t.Id == sessionId && t.UserId == userId, cancellationToken);
        if (token is null) return;
        if (token.RevokedAt is null)
        {
            token.RevokedAt = _dateTime.UtcNow;
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            throw new FluentValidation.ValidationException("رمز فعلی و رمز جدید الزامی هستند.");
        if (request.NewPassword.Length < 12 || request.NewPassword.Length > 128)
            throw new FluentValidation.ValidationException("رمز جدید باید بین ۱۲ تا ۱۲۸ نویسه باشد.");

        var user = await _db.Users.SingleOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw new UnauthorizedAccessException("کاربر احراز هویت‌شده یافت نشد.");
        if (!_passwordHasher.Verify(user.PasswordHash, request.CurrentPassword))
        {
            await TryAuditAsync(new AuditLogRecord(
                AuditOperations.AuthPasswordChange,
                "User",
                userId.ToString(),
                AuditOutcomes.Denied,
                "رمز فعلی نادرست است"),
                cancellationToken);
            throw new UnauthorizedAccessException("رمز فعلی نادرست است.");
        }
        if (_passwordHasher.Verify(user.PasswordHash, request.NewPassword))
            throw new FluentValidation.ValidationException("رمز جدید باید با رمز فعلی تفاوت داشته باشد.");

        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        user.MustChangePassword = false;

        // تغییر رمز همه نشست‌های فعال کاربر را باطل می‌کند؛ توکن‌های دسترسی قبلی
        // (متصل به sid) و توکن‌های بازیابی دیگر قابل استفاده نیستند.
        var now = _dateTime.UtcNow;
        var activeTokens = await _db.RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ToListAsync(cancellationToken);
        foreach (var token in activeTokens)
        {
            token.RevokedAt = now;
        }

        await _db.SaveChangesAsync(cancellationToken);
        await TryAuditAsync(new AuditLogRecord(
            AuditOperations.AuthPasswordChange,
            "User",
            userId.ToString(),
            AuditOutcomes.Success,
            "رمز عبور تغییر کرد"),
            cancellationToken);
    }

    private async Task TryAuditAsync(AuditLogRecord record, CancellationToken cancellationToken)
    {
        if (_auditLog is null) return;
        try
        {
            await _auditLog.RecordAsync(record, cancellationToken);
        }
        catch
        {
            // ثبت رویداد لاگ نباید پاسخ اصلی (مثلاً ۴۰۱) را تغییر دهد یا موفقیت کاذب بسازد.
        }
    }

    private async Task<LoginResponse> IssueTokensAsync(User user, DateTime now, CancellationToken cancellationToken)
    {
        var refreshToken = TokenHasher.GenerateToken();
        var storedToken = CreateRefreshToken(user.Id, TokenHasher.Hash(refreshToken), now);
        _db.RefreshTokens.Add(storedToken);
        return await BuildLoginResponseAsync(user, refreshToken, storedToken.Id, now, cancellationToken);
    }

    private async Task<LoginResponse> BuildLoginResponseAsync(
        User user,
        string refreshToken,
        Guid sessionId,
        DateTime now,
        CancellationToken cancellationToken)
    {
        var (accessToken, expiresAtUtc) = _jwtTokenService.CreateAccessToken(
            user,
            GetRoles(user),
            GetPermissions(user),
            sessionId);

        await _db.SaveChangesAsync(cancellationToken);
        if (_auditLog is not null)
        {
            try
            {
                await _auditLog.RecordAsync(new AuditLogRecord(
                    AuditOperations.AuthLogin,
                    "User",
                    user.Id.ToString(),
                    AuditOutcomes.Success,
                    ActorUserId: user.Id,
                    ActorUsername: user.Username), cancellationToken);
            }
            catch
            {
                // ورود موفق نباید به خاطر خطای ثبت لاگ شکست بخورد؛ رویداد Denied هم ساخته نمی‌شود.
            }
        }
        return new LoginResponse(accessToken, refreshToken, expiresAtUtc, MapUser(user));
    }

    private RefreshToken CreateRefreshToken(Guid userId, string tokenHash, DateTime now) => new()
    {
        UserId = userId,
        TokenHash = tokenHash,
        CreatedAt = now,
        ExpiresAt = now.AddDays(_authOptions.RefreshTokenDays)
    };

    private static IReadOnlyList<string> GetRoles(User user) => user.UserRoles
        .Select(ur => ur.Role.Name)
        .Distinct(StringComparer.Ordinal)
        .OrderBy(n => n, StringComparer.Ordinal)
        .ToList();

    private static IReadOnlyList<string> GetPermissions(User user) => user.UserRoles
        .SelectMany(ur => ur.Role.RolePermissions)
        .Select(rp => rp.Permission.Key)
        .Distinct(StringComparer.Ordinal)
        .OrderBy(k => k, StringComparer.Ordinal)
        .ToList();

    private static UserDto MapUser(User user) => new(
        user.Id,
        user.Username,
        user.Email,
        user.FullName,
        user.IsActive,
        GetRoles(user),
        GetPermissions(user),
        // منوهای دو پنل جداگانه برمی‌گردند؛ پنل سایت و پنل مدیریت هرگز ترکیب نمی‌شوند.
        MenuTreeBuilder.Resolve(user, MenuArea.Site),
        MenuTreeBuilder.Resolve(user, MenuArea.Admin),
        user.MustChangePassword);
}
