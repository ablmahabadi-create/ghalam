using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Identity;

/// <summary>
/// تولیدکننده توکن دسترسی JWT با نقش‌ها (claim «role») و مجوزها (claim «permission»).
/// </summary>
public sealed class JwtTokenService : IJwtTokenService
{
    static JwtTokenService()
    {
        // جلوگیری از نگاشت خودکار انواع claim ها؛ claim ها با نام اصلی حفظ می‌شوند.
        JwtSecurityTokenHandler.DefaultOutboundClaimTypeMap.Clear();
    }

    private readonly JwtOptions _options;
    private readonly IDateTime _dateTime;

    public JwtTokenService(IOptions<JwtOptions> options, IDateTime dateTime)
    {
        _options = options.Value;
        _dateTime = dateTime;
    }

    /// <inheritdoc />
    public (string AccessToken, DateTime ExpiresAtUtc) CreateAccessToken(
        User user,
        IReadOnlyCollection<string> roles,
        IReadOnlyCollection<string> permissions,
        Guid sessionId)
    {
        var now = _dateTime.UtcNow;
        var expiresAtUtc = now.AddMinutes(_options.AccessTokenMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.UniqueName, user.Username),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            // شناسه نشست (ردیف RefreshToken)؛ با ابطال نشست، توکن دسترسی نیز بی‌اعتبار می‌شود.
            new("sid", sessionId.ToString())
        };

        claims.AddRange(roles.Select(role => new Claim("role", role)));
        claims.AddRange(permissions.Distinct(StringComparer.Ordinal).Select(permission => new Claim("permission", permission)));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SecretKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            notBefore: now,
            expires: expiresAtUtc,
            signingCredentials: credentials);

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAtUtc);
    }
}
