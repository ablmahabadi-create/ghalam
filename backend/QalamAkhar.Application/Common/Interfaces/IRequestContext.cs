namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>اطلاعات زمینهٔ درخواست جاری برای همبستگی رویدادها.</summary>
public interface IRequestContext
{
    /// <summary>شناسه همبستگی درخواست (هدر مجاز X-Correlation-ID یا TraceIdentifier)؛ حداکثر ۶۴ نویسه.</summary>
    string? CorrelationId { get; }
}
