using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Infrastructure;

/// <summary>
/// سرویس زمان سرور بر پایه ساعت سیستم (UTC).
/// </summary>
public sealed class DateTimeService : IDateTime
{
    /// <inheritdoc />
    public DateTime UtcNow => DateTime.UtcNow;
}
