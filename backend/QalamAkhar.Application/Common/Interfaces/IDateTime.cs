namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>
/// انتزاع زمان سرور برای آزمون‌پذیری سرویس‌ها.
/// </summary>
public interface IDateTime
{
    /// <summary>زمان جاری سرور (UTC).</summary>
    DateTime UtcNow { get; }
}
