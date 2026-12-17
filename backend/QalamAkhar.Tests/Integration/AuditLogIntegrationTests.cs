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

/// <summary>آزمون ثبت رویداد رد دسترسی (۴۰۳) و ورود ناموفق در سطح API واقعی.</summary>
[TestClass]
public sealed class AuditLogIntegrationTests
{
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

    [TestMethod]
    public async Task ForbiddenAdminRequest_ShouldRecordDeniedAuditEvent()
    {
        var suffix = Guid.NewGuid().ToString("N");
        var username = ("auditdenied-" + suffix)[..24];
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
            var permission = db.Permissions.SingleOrDefault(p => p.Key == Permissions.DesksView);
            if (permission is null)
            {
                permission = new Permission { Key = Permissions.DesksView, Group = "Test", Description = "Desks" };
                db.Permissions.Add(permission);
            }

            var role = new Role { Name = "AuditRole-" + suffix, IsSystemRole = false };
            role.RolePermissions.Add(new RolePermission { RoleId = role.Id, PermissionId = permission.Id, GrantedAt = DateTime.UtcNow });
            db.Roles.Add(role);

            var user = new User
            {
                Username = username,
                Email = username + "@test.local",
                FullName = username,
                IsActive = true,
                PasswordHash = new PasswordHasher().Hash("Passw0rd!12345")
            };
            user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, AssignedAt = DateTime.UtcNow });
            db.Users.Add(user);
            await db.SaveChangesAsync();
        }

        using var login = await _client.PostAsJsonAsync("/api/auth/login", new { usernameOrEmail = username, password = "Passw0rd!12345" });
        Assert.AreEqual(HttpStatusCode.OK, login.StatusCode);
        var body = await login.Content.ReadFromJsonAsync<AuditLoginEnvelope>();
        Assert.IsNotNull(body?.Data);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/admin/users");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", body.Data.AccessToken);
        request.Headers.Add("X-Correlation-ID", "audit-test-corr");
        using var denied = await _client.SendAsync(request);
        Assert.AreEqual(HttpStatusCode.Forbidden, denied.StatusCode);

        using var verifyScope = _factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var deniedLog = await verifyDb.AuditLogs.AsNoTracking()
            .Where(log => log.ActorUsername == username && log.Operation == AuditOperations.AccessDenied)
            .SingleOrDefaultAsync();

        Assert.IsNotNull(deniedLog);
        Assert.AreEqual(AuditOutcomes.Denied, deniedLog.Outcome);
        Assert.AreEqual("audit-test-corr", deniedLog.CorrelationId);
        StringAssert.Contains(deniedLog.TargetId, "/api/admin/users");
    }

    [TestMethod]
    public async Task FailedLogin_ShouldRecordDeniedAuditEvent()
    {
        var suffix = Guid.NewGuid().ToString("N");
        var username = ("auditlogin-" + suffix)[..24];

        using var response = await _client.PostAsJsonAsync("/api/auth/login", new { usernameOrEmail = username, password = "WrongPass!12345" });
        Assert.AreEqual(HttpStatusCode.Unauthorized, response.StatusCode);

        using var verifyScope = _factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<IApplicationDbContext>();
        var log = await verifyDb.AuditLogs.AsNoTracking()
            .Where(entry => entry.ActorUsername == username && entry.Operation == AuditOperations.AuthLogin)
            .SingleOrDefaultAsync();
        Assert.IsNotNull(log);
        Assert.AreEqual(AuditOutcomes.Denied, log.Outcome);
        Assert.IsNull(log.ActorUserId);
    }

    private sealed class AuditLoginEnvelope
    {
        public bool Success { get; set; }
        public AuditLoginData? Data { get; set; }
    }

    private sealed class AuditLoginData
    {
        public string AccessToken { get; set; } = string.Empty;
    }
}
