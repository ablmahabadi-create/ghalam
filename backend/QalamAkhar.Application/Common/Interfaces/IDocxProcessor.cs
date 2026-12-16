namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>
/// تبدیل میان فایل Word (docx) و HTML ویرایشگر.
/// پیاده‌سازی در لایهٔ Infrastructure با DocumentFormat.OpenXml قرار دارد.
/// </summary>
public interface IDocxProcessor
{
    /// <summary>استخراج HTML از یک فایل docx.</summary>
    string ExtractHtml(Stream stream);

    /// <summary>ساخت فایل docx از عنوان و HTML سند.</summary>
    byte[] CreateDocx(string title, string html);
}
