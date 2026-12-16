using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

/// <summary>
/// نقاط پایانی خط پردازش کتاب: بارگذاری، وضعیت، چانک‌ها، پیشرفت ویرایش،
/// تصمیم پیشنهادها و خروجی docx با حفظ ساختار سند اصلی.
/// تمام نقاط پایانی متعلق به پنل سایت هستند و مجوز «Site.Access» می‌خواهند.
/// </summary>
[ApiController]
[Route("api/books")]
[HasPermission(Permissions.SiteAccess)]
public sealed class BooksController : ControllerBase
{
    private const long MaxUploadBytes = QalamAkhar.Application.Features.Books.Processing.BookUploadLimits.MaxBytes;

    private readonly IBookService _books;

    /// <summary>ساخت کنترلر کتاب‌ها.</summary>
    public BooksController(IBookService books)
    {
        _books = books;
    }

    /// <summary>بارگذاری فایل docx کتاب و ورود آن به صف پردازش پس‌زمینه.</summary>
    [HttpPost("upload")]
    [RequestSizeLimit(MaxUploadBytes)]
    public async Task<ActionResult<IApiResponse<BookSummaryDto>>> Upload(
        [FromForm] IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(ApiResponse<BookSummaryDto>.Fail("فایلی برای بارگذاری انتخاب نشده است."));
        }

        await using var stream = file.OpenReadStream();
        var result = await _books.UploadAsync(file.FileName, file.Length, stream, cancellationToken);
        return Ok(ApiResponse<BookSummaryDto>.Ok(result, "کتاب بارگذاری شد و پردازش آغاز گردید."));
    }

    /// <summary>فهرست کتاب‌های بارگذاری‌شدهٔ کاربر جاری، تازه‌ترین اول؛ با فیلتر سطل زباله.</summary>
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<BookSummaryDto>>>> List(
        CancellationToken cancellationToken,
        [FromQuery] bool trash = false)
    {
        var result = await _books.ListAsync(trash, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<BookSummaryDto>>.Ok(result));
    }

    /// <summary>انتقال کتاب به سطل زباله یا حذف دائمی آن.</summary>
    [HttpDelete("{id:guid}")]
    public async Task<ActionResult<IApiResponse<object?>>> Delete(
        Guid id,
        [FromQuery] bool permanent = false,
        CancellationToken cancellationToken = default)
    {
        await _books.DeleteAsync(id, permanent, cancellationToken);
        var message = permanent ? "کتاب برای همیشه حذف شد." : "کتاب به سطل زباله منتقل شد.";
        return Ok(ApiResponse<object?>.Ok(null, message));
    }

    /// <summary>بازگردانی کتاب از سطل زباله.</summary>
    [HttpPost("{id:guid}/restore")]
    public async Task<ActionResult<IApiResponse<object?>>> Restore(
        Guid id,
        CancellationToken cancellationToken)
    {
        await _books.RestoreAsync(id, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "کتاب بازگردانی شد."));
    }

    /// <summary>وضعیت پردازش کتاب همراه درصد پیشرفت و آخرین چانک در حال ویرایش.</summary>
    [HttpGet("{id:guid}/status")]
    public async Task<ActionResult<IApiResponse<BookStatusDto>>> GetStatus(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _books.GetStatusAsync(id, cancellationToken);
        return Ok(ApiResponse<BookStatusDto>.Ok(result));
    }

    /// <summary>دریافت تنظیمات ویراستاری کتاب.</summary>
    [HttpGet("{id:guid}/style-guide")]
    public async Task<ActionResult<IApiResponse<BookStyleGuideDto>>> GetStyleGuide(Guid id, CancellationToken cancellationToken)
    {
        var result = await _books.GetStyleGuideAsync(id, cancellationToken);
        return Ok(ApiResponse<BookStyleGuideDto>.Ok(result));
    }

    /// <summary>ذخیرهٔ تنظیمات ویراستاری کتاب با کنترل بازبینی.</summary>
    [HttpPut("{id:guid}/style-guide")]
    public async Task<ActionResult<IApiResponse<BookStyleGuideDto>>> UpdateStyleGuide(Guid id, [FromBody] UpdateBookStyleGuideRequest request, CancellationToken cancellationToken)
    {
        var result = await _books.UpdateStyleGuideAsync(id, request, cancellationToken);
        return Ok(ApiResponse<BookStyleGuideDto>.Ok(result, "شیوه‌نامه ذخیره شد."));
    }

    /// <summary>فهرست چانک‌های کتاب همراه پیشنهادهای ویرایشی.</summary>
    [HttpGet("{id:guid}/chunks")]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<BookChunkDto>>>> GetChunks(
        Guid id,
        CancellationToken cancellationToken)
    {
        var result = await _books.GetChunksAsync(id, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<BookChunkDto>>.Ok(result));
    }

    /// <summary>ثبت آخرین چانک در حال ویرایش برای ادامهٔ کار کاربر.</summary>
    [HttpPut("{id:guid}/progress")]
    public async Task<ActionResult<IApiResponse<BookStatusDto>>> UpdateProgress(
        Guid id,
        [FromBody] UpdateProgressRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _books.UpdateProgressAsync(id, request, cancellationToken);
        return Ok(ApiResponse<BookStatusDto>.Ok(result, "پیشرفت ویرایش ذخیره شد."));
    }

    /// <summary>ثبت جای دقیق کار (بخش، مکان‌نما، پیمایش) برای ادامهٔ نشست بعد.</summary>
    [HttpPut("{id:guid}/position")]
    public async Task<ActionResult<IApiResponse<BookStatusDto>>> UpdatePosition(
        Guid id,
        [FromBody] UpdateEditorPositionRequest request,
        CancellationToken cancellationToken)
    {
        var result = await _books.UpdatePositionAsync(id, request, cancellationToken);
        return Ok(ApiResponse<BookStatusDto>.Ok(result, "نقطهٔ ادامهٔ کار ذخیره شد."));
    }

    /// <summary>آخرین نقطهٔ ادامهٔ کار کاربر در میان کتاب‌ها؛ برای کارت «ادامه» در فهرست.</summary>
    [HttpGet("resume")]
    public async Task<ActionResult<IApiResponse<EditorResumePointDto?>>> Resume(CancellationToken cancellationToken)
    {
        var result = await _books.GetResumePointAsync(cancellationToken);
        return Ok(ApiResponse<EditorResumePointDto?>.Ok(result));
    }


    /// <summary>خروجی docx ویراسته؛ کپی فایل اصلی با جایگزینی فقط متن چانک‌های ویراسته.</summary>
    [HttpGet("{id:guid}/export")]
    public async Task<IActionResult> Export(Guid id, CancellationToken cancellationToken, [FromQuery] string? bodyFont = null, [FromQuery] string? headingFont = null)
    {
        if (!ValidFontName(bodyFont) || !ValidFontName(headingFont))
            return BadRequest("نام فونت نامعتبر است.");
        var (content, fileName, contentType) = await _books.ExportAsync(id, cancellationToken, bodyFont, headingFont);
        return File(content, contentType, fileName);
    }

    private static bool ValidFontName(string? name)
    {
        if (name is null) return true;
        if (name.Length is 0 or > 160 || name != name.Trim() || name.Any(char.IsControl)) return false;
        try { System.Xml.XmlConvert.VerifyXmlChars(name); return true; }
        catch (System.Xml.XmlException) { return false; }
    }
}
