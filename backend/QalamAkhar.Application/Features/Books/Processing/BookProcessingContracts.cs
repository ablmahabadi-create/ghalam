namespace QalamAkhar.Application.Features.Books.Processing;

/// <summary>
/// پیش‌نویس یک چانک ساخته‌شده از سند docx؛ خروجی چانک‌بند.
/// </summary>
public sealed record BookChunkDraft(
    int ChunkIndex,
    string ChapterTitle,
    string Text,
    int WordCount,
    string ElementMappingJson);

/// <summary>
/// نتیجهٔ کامل چانک‌بندی یک سند.
/// </summary>
public sealed record BookChunkingResult(
    int TotalParagraphs,
    int TotalWords,
    IReadOnlyList<BookChunkDraft> Chunks);

/// <summary>
/// ویرایش یک چانک برای اعمال در خروجی؛ نگاشت ایندکس پاراگراف‌ها + متن ویراسته.
/// </summary>
public sealed record BookChunkEdit(string ElementMappingJson, string EditedText);

/// <summary>
/// قرارداد چانک‌بندی سند docx؛ پیاده‌سازی در لایهٔ Infrastructure با DocumentFormat.OpenXml.
/// مرز چانک‌ها: سرتیترهای Heading 1/2 و در فصل‌های بلند، مرز پاراگراف.
/// </summary>
public interface IBookChunker
{
    /// <summary>چانک‌بندی فایل docx جریان‌شده.</summary>
    BookChunkingResult Chunk(Stream docxStream);
}

/// <summary>
/// قرارداد تولید خروجی docx از کپی فایل اصلی با نگاشت پاراگراف‌ها.
/// قالب ناشر نیز اعمال می‌شود؛ حفظ کامل ساختار و قالب فایل اصلی تضمین نشده است.
/// </summary>
public interface IBookExporter
{
    /// <summary>ساخت خروجی از کپی فایل اصلی و ویرایش‌های چانک‌ها.</summary>
    byte[] Export(Stream originalDocx, IReadOnlyList<BookChunkEdit> edits, string? bodyFont = null, string? headingFont = null);
}

/// <summary>حداکثر حجم فشردهٔ فایل اصلی کتاب.</summary>
public static class BookUploadLimits
{
    public const long MaxBytes = 100L * 1024 * 1024;
}

/// <summary>
/// قرارداد ذخیرهٔ فایل اصلی docx کتاب‌ها؛ پیاده‌سازی در لایهٔ Infrastructure.
/// </summary>
public interface IBookFileStorage
{
    /// <summary>ذخیرهٔ جریان فایل و بازگشت مسیر ذخیره‌شده.</summary>
    string Save(Guid bookId, string fileName, Stream content, CancellationToken cancellationToken = default);

    /// <summary>باز کردن جریان خواندن فایل ذخیره‌شده.</summary>
    Stream Open(string storedPath);

    /// <summary>حذف فایل ذخیره‌شده (در صورت وجود).</summary>
    void Delete(string storedPath);
}
