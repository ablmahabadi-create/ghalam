using Microsoft.AspNetCore.Http;
using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Infrastructure.Identity;

/// <summary>خواندن شناسه همبستگی از زمینهٔ HTTP با اعتبارسنجی سخت‌گیرانه.</summary>
public sealed class RequestContext : IRequestContext
{
    private const int MaxLength = 64;
    private readonly IHttpContextAccessor _httpContextAccessor;

    public RequestContext(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    /// <inheritdoc />
    public string? CorrelationId
    {
        get
        {
            var http = _httpContextAccessor.HttpContext;
            if (http is null) return null;

            var header = http.Request.Headers["X-Correlation-ID"].ToString();
            if (!string.IsNullOrWhiteSpace(header) && IsSafe(header))
            {
                return header;
            }

            var trace = http.TraceIdentifier;
            return !string.IsNullOrWhiteSpace(trace) && IsSafe(trace) ? trace : null;
        }
    }

    private static bool IsSafe(string value) =>
        value.Length <= MaxLength && value.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_' or '.');
}
