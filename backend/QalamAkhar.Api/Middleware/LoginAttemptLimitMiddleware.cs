using System.Net;
using System.Text.Json;
using QalamAkhar.Application.Common.Models;

namespace QalamAkhar.Api.Middleware;

public sealed class LoginAttemptLimitMiddleware(RequestDelegate next, LoginAttemptLimiter limiter)
{
    public async Task InvokeAsync(HttpContext context)
    {
        if (!HttpMethods.IsPost(context.Request.Method)
            || !context.Request.Path.Equals("/api/auth/login", StringComparison.OrdinalIgnoreCase))
        {
            await next(context);
            return;
        }

        context.Request.EnableBuffering();
        string? identity = null;
        try
        {
            using var document = await JsonDocument.ParseAsync(context.Request.Body, cancellationToken: context.RequestAborted);
            if (document.RootElement.TryGetProperty("usernameOrEmail", out var username)
                && username.ValueKind == JsonValueKind.String)
                identity = username.GetString();
        }
        catch (JsonException)
        {
            // The normal request validation returns the malformed-body response.
        }
        finally
        {
            context.Request.Body.Position = 0;
        }

        var ip = context.Connection.RemoteIpAddress?.MapToIPv6().ToString() ?? "unknown";
        var retryAfter = limiter.TryAcquire(identity ?? string.Empty, ip, DateTimeOffset.UtcNow);
        if (retryAfter is null)
        {
            await next(context);
            return;
        }

        context.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        context.Response.Headers.RetryAfter = Math.Max(1, (int)Math.Ceiling(retryAfter.Value.TotalSeconds)).ToString();
        await context.Response.WriteAsJsonAsync(
            ApiResponse<object?>.Fail("تعداد تلاش‌های ورود بیش از حد است؛ ۱۵ دقیقه بعد دوباره تلاش کنید."),
            context.RequestAborted);
    }
}
