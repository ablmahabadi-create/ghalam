using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using QalamAkhar.Domain.Entities;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace QalamAkhar.Tests.Integration;

/// <summary>آزمون خواندن لاگ‌های حسابرسی و خروجی CSV با مجوز مستقل.</summary>
[TestClass]
public class AuditReadIntegrationTests
{
    private const string InitialIntegrationAdminPassword = "IntegrationTestOnly!";
    private static string _integrationAdminPassword = InitialIntegrationAdminPassword;
    private static WebApplicationFactory<Program> _factory = null!;
    private static HttpClient _client = null!;

    [ClassInitialize]
    public static void ClassInit(TestContext _)
    {
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureAppConfiguration((_, configuration) => configuration.AddInMemoryCollection(
                new Dictionary<string, string?>
                {
                    ["AdminSeed:Password"] = InitialIntegrationAdminPassword,
                    ["AdminSeed:ResetPassword"] = "true"
                })));
        _client = _factory.CreateClient();
    }

    [ClassCleanup]
    public static void ClassCleanup()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    private async Task<string?> LoginAdminAsync()
    {
        var password = _integrationAdminPassword;
        using var response = await _client.PostAsJsonAsync("/api/auth/login", new
        {
            usernameOrEmail = "admin",
            password,
        });
        if (!response.IsSuccessStatusCode) return null;
        var body = await response.Content.ReadFromJsonAsync<LoginResponse>();
        if (body?.Data?.User?.MustChangePassword == true)
        {
            var newPassword = $"{password}Changed!42";
            using var changeRequest = new HttpRequestMessage(HttpMethod.Post, "/api/auth/change-password");
            changeRequest.Headers.Authorization = new AuthenticationHeaderValue("Bearer", body.Data.AccessToken);
            changeRequest.Content = JsonContent.Create(new
            {
                currentPassword = password,
                newPassword
            });
            using var changed = await _client.SendAsync(changeRequest);
            if (!changed.IsSuccessStatusCode) return null;
            _integrationAdminPassword = newPassword;

            using var relogin = await _client.PostAsJsonAsync("/api/auth/login", new
            {
                usernameOrEmail = "admin",
                password = newPassword,
            });
            if (!relogin.IsSuccessStatusCode) return null;
            var reloggedBody = await relogin.Content.ReadFromJsonAsync<LoginResponse>();
            return reloggedBody?.Data?.AccessToken;
        }
        return body?.Data?.AccessToken;
    }

    [TestMethod]
    public async Task GetAudit_WithoutToken_Returns401()
    {
        var response = await _client.GetAsync("/api/admin/audit");
        Assert.AreEqual(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [TestMethod]
    public async Task GetAudit_WithAdminToken_ReturnsPagedResult()
    {
        var token = await LoginAdminAsync();
        Assert.IsNotNull(token);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/admin/audit?page=1&pageSize=5");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await _client.SendAsync(request);
        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<AuditPageEnvelope>();
        Assert.IsNotNull(body?.Data);
        Assert.IsTrue(body.Data.PageSize <= 5);
    }

    [TestMethod]
    public async Task ExportAudit_WithAdminToken_ReturnsCsvAndRecordsExportEvent()
    {
        var token = await LoginAdminAsync();
        Assert.IsNotNull(token);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/admin/audit/export");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var response = await _client.SendAsync(request);
        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        var contentType = response.Content.Headers.ContentType?.MediaType;
        Assert.IsTrue(contentType != null && contentType.Contains("text/csv", StringComparison.OrdinalIgnoreCase));

        var text = await response.Content.ReadAsStringAsync();
        Assert.IsTrue(text.StartsWith("Id,OccurredAtUtc"));

        // بررسی ثبت رویداد خودِ دریافت خروجی.
        using var verifyScope = _factory.Services.CreateScope();
        var db = verifyScope.ServiceProvider.GetRequiredService<QalamAkhar.Application.Common.Interfaces.IApplicationDbContext>();
        var exportLog = await db.AuditLogs.AsNoTracking()
            .Where(l => l.Operation == QalamAkhar.Domain.Constants.AuditOperations.AuditExport)
            .OrderByDescending(l => l.OccurredAtUtc)
            .FirstOrDefaultAsync();
        Assert.IsNotNull(exportLog);
        Assert.AreEqual(QalamAkhar.Domain.Constants.AuditOutcomes.Success, exportLog.Outcome);
    }

    private sealed class AuditPageEnvelope
    {
        public bool Success { get; set; }
        public AuditPageData? Data { get; set; }
    }

    private sealed class AuditPageData
    {
        public int PageSize { get; set; }
        public int TotalCount { get; set; }
    }
}

// استفاده از LoginResponse موجود در فضای نام تست‌ها.
