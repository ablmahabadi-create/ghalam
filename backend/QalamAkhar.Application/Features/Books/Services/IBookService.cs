using QalamAkhar.Application.Features.Books.DTOs;

namespace QalamAkhar.Application.Features.Books.Services;

/// <summary>
/// سرویس خط پردازش کتاب: بارگذاری، پیگیری وضعیت، چانک‌ها، پیشرفت ویرایش،
/// تصمیم دربارهٔ پیشنهادها و خروجی docx با حفظ ساختار.
/// </summary>
public interface IBookService
{
    /// <summary>بارگذاری فایل docx، ذخیرهٔ عین فایل اصلی و ورود به صف پردازش پس‌زمینه.</summary>
    Task<BookSummaryDto> UploadAsync(string fileName, long length, Stream stream, CancellationToken cancellationToken = default);

    /// <summary>فهرست کتاب‌های کاربر جاری، تازه‌ترین اول؛ با فیلتر سطل زباله.</summary>
    Task<IReadOnlyList<BookSummaryDto>> ListAsync(bool trash = false, CancellationToken cancellationToken = default);

    /// <summary>انتقال کتاب به سطل زباله یا حذف دائمی آن.</summary>
    Task DeleteAsync(Guid bookId, bool permanent = false, CancellationToken cancellationToken = default);

    /// <summary>بازگردانی کتاب از سطل زباله.</summary>
    Task RestoreAsync(Guid bookId, CancellationToken cancellationToken = default);

    /// <summary>وضعیت پردازش کتاب با درصد پیشرفت.</summary>
    Task<BookStatusDto> GetStatusAsync(Guid bookId, CancellationToken cancellationToken = default);

    /// <summary>دریافت شیوه‌نامهٔ محلی کتاب.</summary>
    Task<BookStyleGuideDto> GetStyleGuideAsync(Guid bookId, CancellationToken cancellationToken = default);

    /// <summary>ذخیرهٔ شیوه‌نامه با کنترل بازبینی.</summary>
    Task<BookStyleGuideDto> UpdateStyleGuideAsync(Guid bookId, UpdateBookStyleGuideRequest request, CancellationToken cancellationToken = default);

    /// <summary>فهرست چانک‌های کتاب همراه پیشنهادها.</summary>
    Task<IReadOnlyList<BookChunkDto>> GetChunksAsync(Guid bookId, CancellationToken cancellationToken = default);

    /// <summary>ثبت آخرین چانک در حال ویرایش برای ادامهٔ کار کاربر.</summary>
    Task<BookStatusDto> UpdateProgressAsync(Guid bookId, UpdateProgressRequest request, CancellationToken cancellationToken = default);

    /// <summary>ثبت جای دقیق کار (بخش، مکان‌نما، پیمایش) برای ادامهٔ نشست بعد.</summary>
    Task<BookStatusDto> UpdatePositionAsync(Guid bookId, UpdateEditorPositionRequest request, CancellationToken cancellationToken = default);

    /// <summary>آخرین نقطهٔ ادامهٔ کار کاربر در میان کتاب‌ها؛ اگر هیچ کتابی باز نشده باشد null.</summary>
    Task<EditorResumePointDto?> GetResumePointAsync(CancellationToken cancellationToken = default);

    /// <summary>پذیرش یا رد یک پیشنهاد و بازسازی متن ویراستهٔ چانک.</summary>
    Task<SuggestionDecisionDto> DecideSuggestionAsync(Guid bookId, Guid chunkId, Guid suggestionId, bool accept, CancellationToken cancellationToken = default);

    /// <summary>فایل خروجی docx ویراسته (کپی فایل اصلی با جایگزینی فقط متن چانک‌ها).</summary>
    Task<(byte[] Content, string FileName, string ContentType)> ExportAsync(Guid bookId, CancellationToken cancellationToken = default, string? bodyFont = null, string? headingFont = null);
}
