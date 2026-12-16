using System.Threading.Channels;

namespace QalamAkhar.Application.Features.Books.Processing;

/// <summary>
/// صف درون‌فرآیندی شناسهٔ کتاب‌های در انتظار پردازش.
/// کانال بدون کرانه با تک‌خواننده؛ در صورت قطعی فرآیند، بازیابی راه‌اندازی
/// کتاب‌های نیمه‌کاره را دوباره در صف قرار می‌دهد.
/// به‌صورت Singleton ثبت می‌شود تا Producer (سرویس بارگذاری) و Consumer (سرویس پس‌زمینه) مشترک باشند.
/// </summary>
public sealed class BookProcessingChannel
{
    private readonly Channel<Guid> _channel = Channel.CreateUnbounded<Guid>(new UnboundedChannelOptions
    {
        SingleReader = true,
        SingleWriter = false
    });

    /// <summary>نویسندهٔ صف برای درج شناسهٔ کتاب.</summary>
    public ChannelWriter<Guid> Writer => _channel.Writer;

    /// <summary>خوانندهٔ صف برای سرویس پس‌زمینه.</summary>
    public ChannelReader<Guid> Reader => _channel.Reader;
}
