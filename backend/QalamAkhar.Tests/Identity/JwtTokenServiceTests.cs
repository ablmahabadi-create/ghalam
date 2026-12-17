using System.IdentityModel.Tokens.Jwt;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;

namespace QalamAkhar.Tests.Identity;

/// <summary>
/// آزمون‌های تولید توکن JWT و claims های نقش و مجوز.
/// </summary>
[TestClass]
public sealed class JwtTokenServiceTests
{
    private const string SecretKey = "Test__Signing__Key__0123456789__ABCDEFGHIJKLMNOPQRSTUVWXYZ";

    private static JwtTokenService CreateService(int minutes = 15)
    {
        var options = Options.Create(new JwtOptions
        {
            Issuer = "QalamAkhar.Api",
            Audience = "QalamAkhar.Client",
            SecretKey = SecretKey,
            AccessTokenMinutes = minutes
        });

        return new JwtTokenService(options, new DateTimeService());
    }

    private static User CreateUser() => new()
    {
        Username = "mahdi",
        Email = "mahdi@test.local",
        FullName = "کاربر آزمایشی",
        IsActive = true
    };

    [TestMethod]
    public void CreateAccessToken_ShouldContainSubUsernameEmail()
    {
        var user = CreateUser();
        var service = CreateService();

        var sessionId = Guid.NewGuid();
        var (accessToken, _) = service.CreateAccessToken(user, ["Editor"], [], sessionId);

        var handler = new JwtSecurityTokenHandler();
        var jwt = handler.ReadJwtToken(accessToken);

        Assert.AreEqual(sessionId.ToString(), jwt.Claims.Single(c => c.Type == "sid").Value);
        Assert.AreEqual(user.Id.ToString(), jwt.Claims.Single(c => c.Type == "sub").Value);
        Assert.AreEqual(user.Username, jwt.Claims.Single(c => c.Type == "unique_name").Value);
        Assert.AreEqual(user.Email, jwt.Claims.Single(c => c.Type == "email").Value);
    }

    [TestMethod]
    public void CreateAccessToken_ShouldContainRoleAndPermissionClaims()
    {
        var user = CreateUser();
        var service = CreateService();

        var (accessToken, _) = service.CreateAccessToken(user, ["Editor", "Viewer"], ["Desks.View", "Users.Manage"], Guid.NewGuid());

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(accessToken);
        var roles = jwt.Claims.Where(c => c.Type == "role").Select(c => c.Value).ToList();
        var permissions = jwt.Claims.Where(c => c.Type == "permission").Select(c => c.Value).ToList();

        CollectionAssert.Contains(roles, "Editor");
        CollectionAssert.Contains(roles, "Viewer");
        CollectionAssert.Contains(permissions, "Desks.View");
        CollectionAssert.Contains(permissions, "Users.Manage");
    }

    [TestMethod]
    public void CreateAccessToken_ExpiryShouldMatchConfiguredMinutes()
    {
        var user = CreateUser();
        var service = CreateService(minutes: 30);

        var (_, expiresAtUtc) = service.CreateAccessToken(user, [], [], Guid.NewGuid());

        var remaining = expiresAtUtc - DateTime.UtcNow;
        Assert.IsTrue(remaining > TimeSpan.FromMinutes(29), "انقضای توکن باید حدوداً ۳۰ دقیقه پس از صدور باشد.");
        Assert.IsTrue(remaining <= TimeSpan.FromMinutes(30), "انقضای توکن نباید بیش از مقدار پیکربندی باشد.");
    }
}
