using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;

namespace QalamAkhar.Tests.Integration;

/// <summary>
/// آزمون‌های یکپارچهٔ ابطال نشست: توکن دسترسی/بازیابی قبلی پس از تغییر نقش،
/// غیرفعال‌سازی، تغییر رمز و خروج نباید دسترسی داشته باشد.
/// </summary>
[TestClass]
public sealed class SessionRevocationIntegrationTests
{
    private const string Password = "Passw0rd!12345";
    private static WebApplicationFactory<Program> _factory = null!;
    private static HttpClient _client = null!;

    [ClassInitialize]
    public static void ClassInit(TestContext _)
    {
        _factory = new WebApplicationFactory<Program>();
        _client = _factory.CreateClient();
    }

    [ClassCleanup]
    public static void ClassCleanup()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private static Guid CreateUserWithRole(string username, string permissionKey)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

        var permission = db.Permissions.SingleOrDefault(p => p.Key == permissionKey);
        if (permission is null)
        {
            permission = new Permission { Key = permissionKey, Group = "Test", Description = permissionKey };
            db.Permissions.Add(permission);
        }

        var role = new Role { Name = "SessionRole-" + username, IsSystemRole = false };
        role.RolePermissions.Add(new RolePermission
        {
            RoleId = role.Id,
            PermissionId = permission.Id,
            GrantedAt = DateTime.UtcNow
        });
        db.Roles.Add(role);

        var user = new User
        {
            Username = username,
            Email = username + "@test.local",
            FullName = username,
            IsActive = true,
            PasswordHash = new PasswordHasher().Hash(Password)
        };
        user.UserRoles.Add(new UserRole
        {
            UserId = user.Id,
            RoleId = role.Id,
            AssignedAt = DateTime.UtcNow
        });
        db.Users.Add(user);
        db.SaveChangesAsync().GetAwaiter().GetResult();

        return user.Id;
    }

    private static void Mutate(Action<IApplicationDbContext> change)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        change(db);
        db.SaveChangesAsync().GetAwaiter().GetResult();
    }

    private async Task<TestSession> LoginAsync(string username, string password = Password)
    {
        using var response = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            usernameOrEmail = username,
            password
        });
        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode, "Login must succeed for test user.");
        var body = await response.Content.ReadFromJsonAsync<TestLoginEnvelope>();
        Assert.IsNotNull(body?.Data);
        return new TestSession(body.Data.AccessToken, body.Data.RefreshToken);
    }

    private async Task<HttpResponseMessage> GetMeAsync(string accessToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/auth/me");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return await _client.SendAsync(request);
    }

    private async Task<HttpStatusCode> RefreshStatusAsync(string refreshToken)
    {
        using var response = await _client.PostAsJsonAsync("/api/auth/refresh", new { refreshToken });
        return response.StatusCode;
    }

    private static string NewUsername(string prefix) => $"{prefix}-{Guid.NewGuid():N}"[..24];

    [TestMethod]
    public async Task OldToken_AfterRoleRevocation_IsDenied()
    {
        var username = NewUsername("revokerole");
        var userId = CreateUserWithRole(username, Permissions.UsersManage);
        var session = await LoginAsync(username);

        using (var before = new HttpRequestMessage(HttpMethod.Get, "/api/admin/users"))
        {
            before.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.AccessToken);
            using var ok = await _client.SendAsync(before);
            Assert.AreEqual(HttpStatusCode.OK, ok.StatusCode);
        }

        Mutate(db =>
        {
            var user = db.Users.Include(u => u.UserRoles).Single(u => u.Id == userId);
            user.UserRoles.Clear();
        });

        using var after = new HttpRequestMessage(HttpMethod.Get, "/api/admin/users");
        after.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.AccessToken);
        using var denied = await _client.SendAsync(after);
        Assert.AreEqual(HttpStatusCode.Forbidden, denied.StatusCode);

        using var me = await GetMeAsync(session.AccessToken);
        Assert.AreEqual(HttpStatusCode.OK, me.StatusCode, "Session stays valid; only the permission is gone.");
    }

    [TestMethod]
    public async Task OldToken_AfterDeactivation_IsDenied()
    {
        var username = NewUsername("revokeoff");
        var userId = CreateUserWithRole(username, Permissions.UsersManage);
        var session = await LoginAsync(username);

        Mutate(db =>
        {
            var user = db.Users.Single(u => u.Id == userId);
            user.IsActive = false;
        });

        using var me = await GetMeAsync(session.AccessToken);
        Assert.AreEqual(HttpStatusCode.Unauthorized, me.StatusCode);
        Assert.AreEqual(HttpStatusCode.Unauthorized, await RefreshStatusAsync(session.RefreshToken));
    }

    [TestMethod]
    public async Task OldToken_AfterPasswordChange_IsDenied()
    {
        var username = NewUsername("revokepw");
        CreateUserWithRole(username, Permissions.UsersManage);
        var session = await LoginAsync(username);

        using (var change = new HttpRequestMessage(HttpMethod.Post, "/api/auth/change-password"))
        {
            change.Headers.Authorization = new AuthenticationHeaderValue("Bearer", session.AccessToken);
            change.Content = JsonContent.Create(new
            {
                currentPassword = Password,
                newPassword = "NewPassw0rd!12345"
            });
            using var changed = await _client.SendAsync(change);
            Assert.AreEqual(HttpStatusCode.OK, changed.StatusCode);
        }

        using var oldMe = await GetMeAsync(session.AccessToken);
        Assert.AreEqual(HttpStatusCode.Unauthorized, oldMe.StatusCode);
        Assert.AreEqual(HttpStatusCode.Unauthorized, await RefreshStatusAsync(session.RefreshToken));

        var newSession = await LoginAsync(username, "NewPassw0rd!12345");
        using var newMe = await GetMeAsync(newSession.AccessToken);
        Assert.AreEqual(HttpStatusCode.OK, newMe.StatusCode);
    }

    [TestMethod]
    public async Task OldToken_AfterLogout_IsDenied_AndOtherSessionStaysActive()
    {
        var username = NewUsername("revokelogout");
        CreateUserWithRole(username, Permissions.UsersManage);
        var first = await LoginAsync(username);
        var second = await LoginAsync(username);

        using (var logout = new HttpRequestMessage(HttpMethod.Post, "/api/auth/logout"))
        {
            logout.Headers.Authorization = new AuthenticationHeaderValue("Bearer", first.AccessToken);
            logout.Content = JsonContent.Create(new { refreshToken = first.RefreshToken });
            using var done = await _client.SendAsync(logout);
            Assert.AreEqual(HttpStatusCode.OK, done.StatusCode);
        }

        using var firstMe = await GetMeAsync(first.AccessToken);
        Assert.AreEqual(HttpStatusCode.Unauthorized, firstMe.StatusCode);
        Assert.AreEqual(HttpStatusCode.Unauthorized, await RefreshStatusAsync(first.RefreshToken));

        using var secondMe = await GetMeAsync(second.AccessToken);
        Assert.AreEqual(HttpStatusCode.OK, secondMe.StatusCode);
        Assert.AreEqual(HttpStatusCode.OK, await RefreshStatusAsync(second.RefreshToken));
    }

    private sealed record TestSession(string AccessToken, string RefreshToken);

    private sealed class TestLoginEnvelope
    {
        public bool Success { get; set; }
        public TestLoginData? Data { get; set; }
    }

    private sealed class TestLoginData
    {
        public string AccessToken { get; set; } = string.Empty;
        public string RefreshToken { get; set; } = string.Empty;
    }
}
