using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace QalamAkhar.Tests.Integration;

[TestClass]
public sealed class LoginRateLimitTests
{
    [TestMethod]
    public async Task Login_ExcessAttemptsAreRejected_EvenWithForgedForwardedAddress()
    {
        // Isolate the in-memory limiter from unrelated integration tests.
        using var factory = new WebApplicationFactory<Program>();
        using var client = factory.CreateClient();
        for (var i = 0; i < 10; i++)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login");
            request.Headers.Add("X-Forwarded-For", $"192.0.2.{i + 1}");
            request.Content = JsonContent.Create(new { usernameOrEmail = "no-such-user", password = "WrongPass1!" });
            using var response = await client.SendAsync(request);
            Assert.AreEqual(HttpStatusCode.Unauthorized, response.StatusCode, $"Attempt {i + 1}");
        }

        using var rejected = await client.PostAsJsonAsync("/api/auth/login", new { usernameOrEmail = "no-such-user", password = "WrongPass1!" });
        Assert.AreEqual(HttpStatusCode.TooManyRequests, rejected.StatusCode);
        using var body = System.Text.Json.JsonDocument.Parse(await rejected.Content.ReadAsStringAsync());
        Assert.IsTrue(body.RootElement.GetProperty("message").GetString()!.Contains("تعداد تلاش"));
        // A separate username from the same IP has its own 10-attempt window.
        using var secondUser = await client.PostAsJsonAsync("/api/auth/login", new { usernameOrEmail = "another-user", password = "WrongPass1!" });
        Assert.AreEqual(HttpStatusCode.Unauthorized, secondUser.StatusCode);

        // The shared IP limit caps total attempts across identities at 50 per 15 minutes.
        for (var i = 0; i < 39; i++)
        {
            using var attempt = await client.PostAsJsonAsync("/api/auth/login", new { usernameOrEmail = $"user-{i}", password = "WrongPass1!" });
            Assert.AreEqual(HttpStatusCode.Unauthorized, attempt.StatusCode);
        }
        using var ipRejected = await client.PostAsJsonAsync("/api/auth/login", new { usernameOrEmail = "user-over-ip-limit", password = "WrongPass1!" });
        Assert.AreEqual(HttpStatusCode.TooManyRequests, ipRejected.StatusCode);

        // The limiter applies to login, not to unrelated endpoints.
        using var other = await client.GetAsync("/api/auth/me");
        Assert.AreEqual(HttpStatusCode.Unauthorized, other.StatusCode);
    }
}
