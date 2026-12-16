using System.Collections.Generic;

namespace QalamAkhar.Api.Middleware;

/// <summary>محدودسازی تلاش ورود بر اساس نام‌کاربری/IP و IP مستقل.</summary>
public sealed class LoginAttemptLimiter
{
    private static readonly TimeSpan Window = TimeSpan.FromMinutes(15);
    private readonly Dictionary<string, WindowCounter> _counters = new(StringComparer.Ordinal);
    private readonly object _gate = new();
    private int _operations;

    public TimeSpan? TryAcquire(string identity, string ip, DateTimeOffset now)
    {
        var normalizedIdentity = string.IsNullOrWhiteSpace(identity)
            ? "<missing>"
            : identity.Trim().ToLowerInvariant();
        var userKey = $"user:{ip}:{normalizedIdentity}";
        var ipKey = $"ip:{ip}";

        lock (_gate)
        {
            if (++_operations % 128 == 0)
            {
                foreach (var key in _counters.Where(pair => now - pair.Value.StartedAt >= Window).Select(pair => pair.Key).ToArray())
                    _counters.Remove(key);
            }

            var userWait = GetWait(userKey, 10, now);
            var ipWait = GetWait(ipKey, 50, now);
            if (userWait is not null)
                return userWait;
            if (ipWait is not null)
                return ipWait;

            Increment(userKey, now);
            Increment(ipKey, now);
            return null;
        }
    }

    private TimeSpan? GetWait(string key, int limit, DateTimeOffset now)
    {
        if (!_counters.TryGetValue(key, out var counter) || now - counter.StartedAt >= Window)
            return null;
        return counter.Count >= limit ? Window - (now - counter.StartedAt) : null;
    }

    private void Increment(string key, DateTimeOffset now)
    {
        if (!_counters.TryGetValue(key, out var counter) || now - counter.StartedAt >= Window)
            _counters[key] = new WindowCounter(now, 1);
        else
            _counters[key] = counter with { Count = counter.Count + 1 };
    }

    private sealed record WindowCounter(DateTimeOffset StartedAt, int Count);
}
