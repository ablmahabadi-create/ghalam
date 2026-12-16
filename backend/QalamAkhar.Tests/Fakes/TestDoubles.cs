using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Tests.Fakes;

/// <summary>جایگزین سرویس کاربر جاری برای آزمون‌های واحد.</summary>
internal sealed class FakeCurrentUser : ICurrentUserService
{
    public FakeCurrentUser(Guid? userId)
    {
        UserId = userId;
    }

    public Guid? UserId { get; set; }
}

/// <summary>جایگزین پردازشگر docx که به فایل واقعی نیاز ندارد.</summary>
internal sealed class FakeDocxProcessor : IDocxProcessor
{
    public string ExtractedHtml { get; set; } = "<p>متن آزمایشی</p>";

    public string LastTitle { get; private set; } = string.Empty;

    public string ExtractHtml(Stream stream) => ExtractedHtml;

    public byte[] CreateDocx(string title, string html)
    {
        LastTitle = title;
        return System.Text.Encoding.UTF8.GetBytes($"{title}|{html}");
    }
}
