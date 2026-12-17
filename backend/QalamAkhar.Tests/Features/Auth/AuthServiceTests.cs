using System.IdentityModel.Tokens.Jwt;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Common.Options;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Application.Features.Auth.Services;
using QalamAkhar.Application.Features.Auth.Validators;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Features.Auth;

/// <summary>
/// آزمون‌های سرویس احراز هویت: ورود، تمدید، خروج.
/// </summary>
[TestClass]
public sealed class AuthServiceTests
{
    private const string Password = "Passw0rd!";

    private sealed class TestCurrentUser(Guid? userId) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
    }

    private static AuthService CreateService(AppDbContext db, bool withAudit = false)
    {
        var dateTime = new DateTimeService();
        var jwt = new JwtTokenService(
            Options.Create(new JwtOptions
            {
                Issuer = "QalamAkhar.Api",
                Audience = "QalamAkhar.Client",
                SecretKey = "Test__Signing__Key__0123456789__ABCDEFGHIJKLMNOPQRSTUVWXYZ"
            }),
            dateTime);

        return new AuthService(
            db,
            new PasswordHasher(),
            jwt,
            dateTime,
            Options.Create(new AuthOptions()),
            new LoginRequestValidator(),
            new RefreshTokenRequestValidator(),
            new LogoutRequestValidator(),
            withAudit ? new AuditLogService(db, new TestCurrentUser(null), dateTime) : null);
    }

    private static AppDbContext CreateSeededDb()
    {
        var db = TestDb.Create();
        var desksView = TestDb.AddPermission(db, Permissions.DesksView);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var editorRole = TestDb.AddRole(db, "Editor", isSystemRole: false, desksView);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, desksView, usersManage);
        TestDb.AddUser(db, "mahdi", Password, isActive: true, editorRole);
        TestDb.AddUser(db, "inactive", Password, isActive: false, editorRole);
        db.SaveChanges();
        return db;
    }

    [TestMethod]
    public async Task Login_WithValidCredentials_ShouldReturnTokensAndUserWithRolesAndPermissions()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var response = await service.LoginAsync(new("mahdi", Password));

        Assert.IsFalse(string.IsNullOrWhiteSpace(response.AccessToken));
        Assert.IsFalse(string.IsNullOrWhiteSpace(response.RefreshToken));
        Assert.AreEqual("mahdi", response.User.Username);
        CollectionAssert.Contains(response.User.Roles.ToList(), "Editor");
        CollectionAssert.Contains(response.User.Permissions.ToList(), Permissions.DesksView);
        Assert.IsFalse(response.User.Permissions.Contains(Permissions.UsersManage));
        Assert.AreEqual(1, await db.RefreshTokens.CountAsync());
    }

    [TestMethod]
    public async Task Login_ShouldReturnMenusAssignedToRoleAndFilteredByPermission()
    {
        var db = TestDb.Create();
        var desksView = TestDb.AddPermission(db, Permissions.DesksView);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var editorRole = TestDb.AddRole(db, "Editor", isSystemRole: false, desksView, usersManage);
        var home = TestDb.AddMenu(db, "خانه", "/");
        var desk = TestDb.AddMenu(db, "میز کار", "/desk", Permissions.DesksView);
        var adminPanel = TestDb.AddMenu(db, "پنل مدیریت", "/admin", Permissions.UsersManage, area: MenuArea.Admin);
        TestDb.AssignMenu(editorRole, home);
        TestDb.AssignMenu(editorRole, desk);
        TestDb.AssignMenu(editorRole, adminPanel);
        TestDb.AddUser(db, "mahdi", Password, isActive: true, editorRole);
        db.SaveChanges();

        var service = CreateService(db);
        var response = await service.LoginAsync(new("mahdi", Password));
        var me = await service.GetCurrentUserAsync(response.User.Id);

        // منوهای سایت و پنل مدیریت در دو فهرست جداگانه برمی‌گردند و هرگز ترکیب نمی‌شوند.
        Assert.AreEqual(2, response.User.Menus.Count);
        CollectionAssert.AreEquivalent(
            new List<string> { "/", "/desk" },
            response.User.Menus.Select(m => m.Path).ToList());
        Assert.AreEqual(1, response.User.AdminMenus.Count);
        Assert.AreEqual("/admin", response.User.AdminMenus[0].Path);
        Assert.AreEqual(MenuArea.Admin, response.User.AdminMenus[0].Area);
        Assert.AreEqual(2, me.Menus.Count);
        Assert.AreEqual(1, me.AdminMenus.Count);
    }

    [TestMethod]
    public async Task Login_WithOnlySiteRole_ShouldNotReturnAdminMenus()
    {
        // کاربر عادی پنل سایت فقط منوهای سایت را می‌بیند؛ فهرست منوهای مدیریت خالی است.
        var db = TestDb.Create();
        var siteAccess = TestDb.AddPermission(db, Permissions.SiteAccess);
        var memberRole = TestDb.AddRole(db, "Member", isSystemRole: true, siteAccess);
        var docs = TestDb.AddMenu(db, "اسناد من", "/docs", Permissions.SiteAccess);
        TestDb.AssignMenu(memberRole, docs);
        TestDb.AddUser(db, "sara", Password, isActive: true, memberRole);
        db.SaveChanges();

        var service = CreateService(db);
        var response = await service.LoginAsync(new("sara", Password));

        Assert.AreEqual(1, response.User.Menus.Count);
        Assert.AreEqual("/docs", response.User.Menus[0].Path);
        Assert.AreEqual(MenuArea.Site, response.User.Menus[0].Area);
        Assert.AreEqual(0, response.User.AdminMenus.Count);
    }

    [TestMethod]
    public async Task Login_WithWrongPassword_ShouldThrowUnauthorized()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.LoginAsync(new("mahdi", "WrongPass1!")));
    }

    [TestMethod]
    public async Task Login_WithUnknownUser_ShouldThrowUnauthorized()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.LoginAsync(new("ghost", Password)));
    }

    [TestMethod]
    public async Task Login_WithInactiveUser_ShouldThrowUnauthorized()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.LoginAsync(new("inactive", Password)));
    }

    [TestMethod]
    public async Task Login_WithShortPassword_ShouldThrowValidationException()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.LoginAsync(new("mahdi", "123")));
    }

    [TestMethod]
    public async Task Refresh_WithValidToken_ShouldRotateAndRevokeOldToken()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var login = await service.LoginAsync(new("mahdi", Password));

        var refreshed = await service.RefreshAsync(new(login.RefreshToken));

        Assert.AreNotEqual(login.RefreshToken, refreshed.RefreshToken);
        Assert.AreNotEqual(login.AccessToken, refreshed.AccessToken);

        var tokens = await db.RefreshTokens.ToListAsync();
        Assert.AreEqual(2, tokens.Count);

        var oldToken = tokens.Single(t => t.TokenHash == Application.Common.Security.TokenHasher.Hash(login.RefreshToken));
        Assert.IsNotNull(oldToken.RevokedAt);
        Assert.IsNotNull(oldToken.ReplacedByTokenHash);
    }

    [TestMethod]
    public async Task Refresh_WithRevokedToken_ShouldThrowUnauthorized()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var login = await service.LoginAsync(new("mahdi", Password));
        await service.RefreshAsync(new(login.RefreshToken));

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.RefreshAsync(new(login.RefreshToken)));
    }

    [TestMethod]
    public async Task Refresh_WithUnknownToken_ShouldThrowUnauthorized()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.RefreshAsync(new("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")));
    }

    [TestMethod]
    public async Task Logout_ShouldRevokeRefreshToken()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var login = await service.LoginAsync(new("mahdi", Password));

        await service.LogoutAsync(new(login.RefreshToken), login.User.Id);

        var token = await db.RefreshTokens.SingleAsync();
        Assert.IsNotNull(token.RevokedAt);
    }

    [TestMethod]
    public async Task Logout_WithDifferentUser_ShouldThrowUnauthorized()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var login = await service.LoginAsync(new("mahdi", Password));

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.LogoutAsync(new(login.RefreshToken), Guid.NewGuid()));
    }

    [TestMethod]
    public async Task GetCurrentUser_ShouldReturnUserWithRolesAndPermissions()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var login = await service.LoginAsync(new("mahdi", Password));

        var me = await service.GetCurrentUserAsync(login.User.Id);

        Assert.AreEqual("mahdi", me.Username);
        CollectionAssert.Contains(me.Roles.ToList(), "Editor");
        CollectionAssert.Contains(me.Permissions.ToList(), Permissions.DesksView);
    }

    [TestMethod]
    public async Task ChangePassword_ClearsForcedChangeAndAcceptsNewPassword()
    {
        var db = CreateSeededDb();
        var user = await db.Users.SingleAsync(item => item.Username == "mahdi");
        user.MustChangePassword = true;
        await db.SaveChangesAsync();
        var service = CreateService(db);

        await service.ChangePasswordAsync(user.Id, new(Password, "NewStrongPassword!42"));

        Assert.IsFalse((await db.Users.SingleAsync(item => item.Id == user.Id)).MustChangePassword);
        var currentUser = await service.GetCurrentUserAsync(user.Id);
        Assert.IsFalse(currentUser.MustChangePassword);
        await service.LoginAsync(new("mahdi", "NewStrongPassword!42"));
        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.LoginAsync(new("mahdi", Password)));
    }

    [TestMethod]
    public async Task Login_ShouldBindAccessTokenToRefreshTokenSession()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var response = await service.LoginAsync(new("mahdi", Password));

        var tokenRow = await db.RefreshTokens.SingleAsync();
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(response.AccessToken);
        Assert.AreEqual(tokenRow.Id.ToString(), jwt.Claims.Single(c => c.Type == "sid").Value);
    }

    [TestMethod]
    public async Task Refresh_ShouldRotateSessionId()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var login = await service.LoginAsync(new("mahdi", Password));

        var refreshed = await service.RefreshAsync(new(login.RefreshToken));

        var firstSid = new JwtSecurityTokenHandler().ReadJwtToken(login.AccessToken).Claims.Single(c => c.Type == "sid").Value;
        var secondSid = new JwtSecurityTokenHandler().ReadJwtToken(refreshed.AccessToken).Claims.Single(c => c.Type == "sid").Value;
        Assert.AreNotEqual(firstSid, secondSid);

        var activeToken = await db.RefreshTokens.SingleAsync(t => t.RevokedAt == null);
        Assert.AreEqual(activeToken.Id.ToString(), secondSid);
    }

    [TestMethod]
    public async Task ChangePassword_ShouldRevokeAllRefreshTokens()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var firstLogin = await service.LoginAsync(new("mahdi", Password));
        var secondLogin = await service.LoginAsync(new("mahdi", Password));
        var user = await db.Users.SingleAsync(item => item.Username == "mahdi");

        await service.ChangePasswordAsync(user.Id, new(Password, "NewStrongPassword!42"));

        Assert.IsTrue(await db.RefreshTokens.AllAsync(t => t.RevokedAt != null));
        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.RefreshAsync(new(firstLogin.RefreshToken)));
        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.RefreshAsync(new(secondLogin.RefreshToken)));
    }

    [TestMethod]
    public async Task Logout_ShouldRevokeOnlyCurrentSession()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var firstLogin = await service.LoginAsync(new("mahdi", Password));
        var secondLogin = await service.LoginAsync(new("mahdi", Password));

        await service.LogoutAsync(new(firstLogin.RefreshToken), firstLogin.User.Id);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.RefreshAsync(new(firstLogin.RefreshToken)));
        var refreshed = await service.RefreshAsync(new(secondLogin.RefreshToken));
        Assert.IsFalse(string.IsNullOrWhiteSpace(refreshed.AccessToken));
    }

    [TestMethod]
    public async Task Login_WithWrongPassword_ShouldRecordDeniedAuditWithoutSuccess()
    {
        var db = CreateSeededDb();
        var service = CreateService(db, withAudit: true);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.LoginAsync(new("mahdi", "WrongPass1!")));

        var logs = await db.AuditLogs.AsNoTracking().ToListAsync();
        Assert.AreEqual(1, logs.Count);
        Assert.AreEqual(Domain.Constants.AuditOutcomes.Denied, logs[0].Outcome);
        Assert.IsFalse(logs.Any(l => l.Outcome == Domain.Constants.AuditOutcomes.Success));
    }

    [TestMethod]
    public async Task ChangePassword_Success_ShouldRecordAuditWithoutSecrets()
    {
        var db = CreateSeededDb();
        var user = await db.Users.SingleAsync(item => item.Username == "mahdi");
        var service = CreateService(db, withAudit: true);
        const string newPassword = "NewStrongPassword!42";

        await service.ChangePasswordAsync(user.Id, new(Password, newPassword));

        var logs = await db.AuditLogs.AsNoTracking().ToListAsync();
        var success = logs.Single(l => l.Outcome == Domain.Constants.AuditOutcomes.Success);
        Assert.AreEqual(Domain.Constants.AuditOperations.AuthPasswordChange, success.Operation);
        Assert.IsFalse(success.ToString()!.Contains(newPassword, StringComparison.Ordinal));
        Assert.IsFalse(logs.Any(l => (l.Reason ?? string.Empty).Contains(newPassword, StringComparison.Ordinal)));
    }

    [TestMethod]
    public async Task ChangePassword_WithIncorrectCurrentPassword_ShouldFail()
    {
        var db = CreateSeededDb();
        var user = await db.Users.SingleAsync(item => item.Username == "mahdi");
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<UnauthorizedAccessException>(
            () => service.ChangePasswordAsync(user.Id, new("WrongPassword!", "NewStrongPassword!42")));
    }
}
