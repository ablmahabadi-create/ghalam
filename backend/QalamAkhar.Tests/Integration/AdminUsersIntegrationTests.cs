using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace QalamAkhar.Tests.Integration;

[TestClass]
public class AdminUsersIntegrationTests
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
            changeRequest.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", body.Data.AccessToken);
            changeRequest.Content = JsonContent.Create(new
            {
                currentPassword = password,
                newPassword
            });
            using var changed = await _client.SendAsync(changeRequest);
            if (!changed.IsSuccessStatusCode) return null;
            _integrationAdminPassword = newPassword;

            // تغییر رمز همه نشست‌های قبلی را باطل می‌کند؛ ورود مجدد با رمز جدید لازم است.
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
    public async Task GetAdminUsers_WithoutToken_Returns401()
    {
        var response = await _client.GetAsync("/api/admin/users");
        Assert.AreEqual(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [TestMethod]
    public async Task GetAdminUsers_WithAdminToken_Returns200()
    {
        var token = await LoginAdminAsync();
        Assert.IsNotNull(token);

        using var request = new HttpRequestMessage(HttpMethod.Get, "/api/admin/users");
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        var response = await _client.SendAsync(request);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        var users = await response.Content.ReadFromJsonAsync<ApiEnvelope<List<UserDto>>>();
        Assert.IsTrue(users?.Success == true);
        Assert.IsTrue(users?.Data?.Count >= 1);
    }

    [TestMethod]
    public async Task PrintPdf_WithAdminToken_ReturnsPdf()
    {
        var token = await LoginAdminAsync();
        Assert.IsNotNull(token);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/print/pdf");
        request.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        request.Content = JsonContent.Create(new
        {
            title = "تست",
            html = "<p>متن آزمایشی</p>",
            widthMm = 145.0,
            heightMm = 215.0,
            fontSizePt = 11.0,
            lineHeight = 1.95,
        });
        var response = await _client.SendAsync(request);

        Assert.AreEqual(HttpStatusCode.OK, response.StatusCode);
        Assert.AreEqual("application/pdf", response.Content.Headers.ContentType?.MediaType);
    }
}

public sealed class LoginResponse
{
    public bool Success { get; set; }
    public LoginData? Data { get; set; }
}

public sealed class LoginData
{
    public string AccessToken { get; set; } = string.Empty;
    public LoginUser? User { get; set; }
}

public sealed class LoginUser
{
    public bool MustChangePassword { get; set; }
}

public sealed class ApiEnvelope<T>
{
    public bool Success { get; set; }
    public T? Data { get; set; }
}

public sealed class UserDto
{
    public string Username { get; set; } = string.Empty;
}
