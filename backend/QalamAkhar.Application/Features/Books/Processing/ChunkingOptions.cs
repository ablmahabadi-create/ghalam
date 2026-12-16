namespace QalamAkhar.Application.Features.Books.Processing;

/// <summary>
/// بازهٔ واژه‌های چانک‌بندی کتاب؛ از بخش «BookChunking» در appsettings.json خوانده می‌شود.
/// مقدار پیش‌فرض: کمینه ۳۰۰، هدف ۱۰۰۰ و سقف ۱۲۰۰ واژه (بازهٔ بهینهٔ ۸۰۰ تا ۱۲۰۰ واژه).
/// </summary>
public sealed class ChunkingOptions
{
    /// <summary>نام بخش پیکربندی.</summary>
    public const string SectionName = "BookChunking";

    /// <summary>کمینهٔ واژه در یک چانک؛ چانک کوچک‌تر (در ادامهٔ فصل) به چانک پیشین می‌چسبد.</summary>
    public int MinWords { get; set; } = 190;

    /// <summary>واژهٔ هدف هر چانک؛ پس از رسیدن به آن، شکستن در مرز پاراگراف انجام می‌شود.</summary>
    public int TargetWords { get; set; } = 320;

    /// <summary>سقف سخت واژهٔ هر چانک؛ هیچ پاراگراف یا جدولی برای رعایت آن نصف نمی‌شود.</summary>
    public int MaxWords { get; set; } = 500;
}
