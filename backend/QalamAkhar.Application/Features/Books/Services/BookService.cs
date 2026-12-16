using System.Text.Json;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.Services;

/// <summary>
/// پیاده‌سازی سرویس خط پردازش کتاب.
/// </summary>
public sealed class BookService : IBookService
{
    private const long MaxUploadBytes = BookUploadLimits.MaxBytes;

    /// <summary>جداساز پاراگراف‌ها در متن چانک.</summary>
    public const string ParagraphSeparator = "\n\n";

    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;
    private readonly IDateTime _dateTime;
    private readonly IBookFileStorage _storage;
    private readonly IBookExporter _exporter;
    private readonly BookProcessingChannel _channel;
    private readonly IValidator<UpdateProgressRequest> _progressValidator;
    private readonly IValidator<UpdateEditorPositionRequest> _positionValidator;

    public BookService(
        IApplicationDbContext db,
        ICurrentUserService currentUser,
        IDateTime dateTime,
        IBookFileStorage storage,
        IBookExporter exporter,
        BookProcessingChannel channel,
        IValidator<UpdateProgressRequest> progressValidator,
        IValidator<UpdateEditorPositionRequest> positionValidator)
    {
        _db = db;
        _currentUser = currentUser;
        _dateTime = dateTime;
        _storage = storage;
        _exporter = exporter;
        _channel = channel;
        _progressValidator = progressValidator;
        _positionValidator = positionValidator;
    }

    /// <inheritdoc />
    public async Task<BookSummaryDto> UploadAsync(string fileName, long length, Stream stream, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(fileName))
        {
            throw new ValidationException("نام فایل ارسالی نامعتبر است.");
        }

        if (length <= 0)
        {
            throw new ValidationException("فایل ارسالی خالی است.");
        }

        if (length > MaxUploadBytes)
        {
            throw new ValidationException("حجم فایل کتاب باید کمتر از ۱۰۰ مگابایت باشد.");
        }

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (extension is not ".docx")
        {
            throw new ValidationException("برای خط پردازش کتاب فقط فایل docx پشتیبانی می‌شود.");
        }

        var userId = _currentUser.UserId
            ?? throw new UnauthorizedAccessException("شناسایی کاربر انجام نشد.");

        var title = Path.GetFileNameWithoutExtension(fileName).Trim();
        if (string.IsNullOrWhiteSpace(title))
        {
            title = "کتاب بدون عنوان";
        }

        var book = new Book
        {
            OwnerUserId = userId,
            Title = title.Length > 300 ? title[..300] : title,
            OriginalFileName = Path.GetFileName(fileName),
            Status = BookStatus.Uploaded
        };

        // The file belongs to this book, not to the user: a user can upload
        // many books and none may overwrite another book's original file.
        var storedPath = _storage.Save(book.Id, fileName, stream, cancellationToken);
        book.OriginalFileKey = storedPath;
        try
        {
            _db.Books.Add(book);
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            // Only this newly-created book path is eligible for cleanup.
            _storage.Delete(storedPath);
            throw;
        }

        _channel.Writer.TryWrite(book.Id);

        return new BookSummaryDto(
            book.Id,
            book.Title,
            book.Status,
            book.TotalChunks,
            book.ProcessedChunks,
            book.ErrorMessage,
            book.CreatedAt);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<BookSummaryDto>> ListAsync(bool trash = false, CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        // فیلتر حذف نرم به‌صورت سراسری اعمال می‌شود؛ برای دیدن سطل زباله آن را نادیده می‌گیریم.
        return await _db.Books
            .AsNoTracking()
            .IgnoreQueryFilters()
            .Where(b => b.OwnerUserId == userId && b.IsDeleted == trash)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookSummaryDto(
                b.Id,
                b.Title,
                b.Status,
                b.TotalChunks,
                b.ProcessedChunks,
                b.ErrorMessage,
                b.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task DeleteAsync(Guid bookId, bool permanent = false, CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        var book = await _db.Books
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(b => b.Id == bookId && b.OwnerUserId == userId, cancellationToken)
            ?? throw new NotFoundException("کتاب موردنظر یافت نشد.");

        if (permanent)
        {
            if (!book.IsDeleted)
            {
                throw new ConflictException("برای حذف دائمی، ابتدا کتاب را به سطل زباله ببرید.");
            }

            _db.Books.Remove(book);
        }
        else
        {
            if (book.IsDeleted)
            {
                return;
            }

            book.IsDeleted = true;
            book.DeletedAt = _dateTime.UtcNow;
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task RestoreAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        var book = await _db.Books
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(b => b.Id == bookId && b.OwnerUserId == userId, cancellationToken)
            ?? throw new NotFoundException("کتاب موردنظر یافت نشد.");

        if (book.IsDeleted)
        {
            book.IsDeleted = false;
            book.DeletedAt = null;
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    /// <inheritdoc />
    public async Task<BookStatusDto> GetStatusAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        return await MapStatusWithChapterAsync(book, cancellationToken);
    }

    private sealed record StoredStyleGuide(bool VirastarEnabled, bool CompoundsEnabled, IReadOnlyList<string> ProtectedTerms);

    private static BookStyleGuideDto MapStyleGuide(Book book)
    {
        var settings = book.StyleGuideJson is null
            ? new StoredStyleGuide(true, true, Array.Empty<string>())
            : JsonSerializer.Deserialize<StoredStyleGuide>(book.StyleGuideJson)
                ?? throw new InvalidOperationException("شیوه‌نامهٔ ذخیره‌شده نامعتبر است.");
        return new BookStyleGuideDto(settings.VirastarEnabled, settings.CompoundsEnabled, settings.ProtectedTerms, book.StyleGuideRevision);
    }

    /// <inheritdoc />
    public async Task<BookStyleGuideDto> GetStyleGuideAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        return MapStyleGuide(book);
    }

    /// <inheritdoc />
    public async Task<BookStyleGuideDto> UpdateStyleGuideAsync(Guid bookId, UpdateBookStyleGuideRequest request, CancellationToken cancellationToken = default)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        // Avoid changing the concurrency token while the background worker is
        // still updating the same book row.
        if (book.Status != BookStatus.Ready)
            throw new ConflictException("شیوه‌نامه پس از آماده‌شدن کتاب قابل ذخیره است.");
        if (request.ExpectedRevision is null || request.ExpectedRevision != book.StyleGuideRevision)
            throw new ConflictException("شیوه‌نامه تغییر کرده است؛ دوباره آن را دریافت کنید.");
        if (request.ProtectedTerms is null || request.ProtectedTerms.Count > 100 ||
            request.ProtectedTerms.Any(term => string.IsNullOrWhiteSpace(term) || term.Length > 100 || term.Contains('\n') || term.Contains('\r')))
            throw new ValidationException("واژه‌های محافظت‌شده نامعتبرند؛ حداکثر ۱۰۰ مورد، هر مورد حداکثر ۱۰۰ نویسه و یک‌خطی مجاز است.");

        var terms = request.ProtectedTerms.Select(term => term.Trim()).Distinct(StringComparer.Ordinal).ToArray();
        book.StyleGuideJson = JsonSerializer.Serialize(new StoredStyleGuide(request.VirastarEnabled, request.CompoundsEnabled, terms));
        book.StyleGuideRevision = Guid.NewGuid();
        await _db.SaveChangesAsync(cancellationToken);
        return MapStyleGuide(book);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<BookChunkDto>> GetChunksAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        await RequireOwnedBookAsync(bookId, cancellationToken);

        var chapters = await _db.Chapters
            .AsNoTracking()
            .Where(c => c.BookId == bookId)
            .OrderBy(c => c.Index)
            .ToListAsync(cancellationToken);

        var chapterIds = chapters.Select(c => c.Id).ToList();
        var suggestions = await _db.Suggestions
            .AsNoTracking()
            .Where(s => chapterIds.Contains(s.ChapterId))
            .OrderBy(s => s.Start)
            .ToListAsync(cancellationToken);

        var suggestionsByChapter = suggestions.ToLookup(s => s.ChapterId);

        return chapters.Select(c => new BookChunkDto(
                c.Id,
                c.Index,
                c.Title,
                c.WordCount,
                BookChunkStatus.Completed,
                c.OriginalHtml,
                c.CurrentHtml,
                suggestionsByChapter[c.Id].Select(MapSuggestion).ToList(),
                c.IsReviewed,
                c.Id))
            .ToList();
    }

    /// <inheritdoc />
    public async Task<BookStatusDto> UpdateProgressAsync(Guid bookId, UpdateProgressRequest request, CancellationToken cancellationToken = default)
    {
        await _progressValidator.ValidateAndThrowAsync(request, cancellationToken);

        var book = await RequireOwnedBookAsync(bookId, cancellationToken);

        if (book.TotalChunks > 0 && (request.LastEditedChunkIndex < 0 || request.LastEditedChunkIndex >= book.TotalChunks))
        {
            throw new ValidationException("شمارهٔ چانک خارج از محدودهٔ کتاب است.");
        }

        if (request.IsReviewed is bool reviewed)
        {
            var chapter = await _db.Chapters.SingleOrDefaultAsync(c =>
                c.BookId == bookId && c.Index == request.LastEditedChunkIndex &&
                c.ProcessingStatus == ChapterProcessingStatus.Ready, cancellationToken)
                ?? throw new ValidationException("این بخش هنوز برای بازبینی آماده نیست.");
            chapter.IsReviewed = reviewed;
        }
        book.LastEditedChunkIndex = request.LastEditedChunkIndex;
        await _db.SaveChangesAsync(cancellationToken);

        return MapStatus(book);
    }

    /// <inheritdoc />
    public async Task<BookStatusDto> UpdatePositionAsync(Guid bookId, UpdateEditorPositionRequest request, CancellationToken cancellationToken = default)
    {
        await _positionValidator.ValidateAndThrowAsync(request, cancellationToken);

        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        int chunkIndex;
        if (request.ChapterId is { } chapterId)
        {
            chunkIndex = await _db.Chapters
                .Where(chapter => chapter.BookId == bookId && chapter.Id == chapterId)
                .Select(chapter => (int?)chapter.Index)
                .SingleOrDefaultAsync(cancellationToken)
                ?? throw new ValidationException("این فصل در کتاب وجود ندارد.");
        }
        else
        {
            chunkIndex = request.ChunkIndex!.Value;
            if (book.TotalChunks > 0 && chunkIndex >= book.TotalChunks)
                throw new ValidationException("شمارهٔ بخش خارج از محدودهٔ کتاب است.");

            var chapterExists = await _db.Chapters
                .AnyAsync(chapter => chapter.BookId == bookId && chapter.Index == chunkIndex, cancellationToken);
            if (!chapterExists)
                throw new ValidationException("این بخش در کتاب وجود ندارد.");
        }

        book.LastEditedChunkIndex = chunkIndex;
        book.EditorCursorOffset = request.CursorOffset;
        book.EditorScrollRatio = request.ScrollRatio;
        book.LastOpenedAtUtc = _dateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);

        return await MapStatusWithChapterAsync(book, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<EditorResumePointDto?> GetResumePointAsync(CancellationToken cancellationToken = default)
    {
        var userId = RequireUserId();

        var book = await _db.Books
            .AsNoTracking()
            .Where(b => b.OwnerUserId == userId && b.LastOpenedAtUtc != null)
            .OrderByDescending(b => b.LastOpenedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        if (book is null)
        {
            return null;
        }

        var chapterTitle = await _db.Chapters
            .AsNoTracking()
            .Where(c => c.BookId == book.Id && c.Index == book.LastEditedChunkIndex)
            .Select(c => c.Title)
            .FirstOrDefaultAsync(cancellationToken);

        return new EditorResumePointDto(
            book.Id,
            book.Title,
            book.Status,
            book.LastEditedChunkIndex,
            chapterTitle,
            book.TotalChunks,
            book.EditorCursorOffset,
            book.EditorScrollRatio,
            book.LastOpenedAtUtc!.Value,
            await FindPositionChapterAsync(book, cancellationToken));
    }

    /// <inheritdoc />
    public async Task<SuggestionDecisionDto> DecideSuggestionAsync(Guid bookId, Guid chunkId, Guid suggestionId, bool accept, CancellationToken cancellationToken = default)
    {
        await RequireOwnedBookAsync(bookId, cancellationToken);

        var chapter = await _db.Chapters
            .SingleOrDefaultAsync(c => c.Id == chunkId && c.BookId == bookId, cancellationToken);

        if (chapter is null)
        {
            throw new NotFoundException("بخش موردنظر یافت نشد.");
        }

        // Legacy offsets refer to an old plaintext copy and carry no revision.
        // Accepting OR dismissing used to rebuild EditedText, possibly silently
        // overwriting or diverging from current editor content. Use the editor's
        // version-checked update path instead; no state is changed here.
        throw new ConflictException("مسیر قدیمی پیشنهادها متوقف شده است. بخش کتاب را در ویرایشگر باز کنید و پیشنهاد را با متن و بازبینی فعلی بررسی و ذخیره کنید.");
    }

    /// <inheritdoc />
    public async Task<(byte[] Content, string FileName, string ContentType)> ExportAsync(Guid bookId, CancellationToken cancellationToken = default, string? bodyFont = null, string? headingFont = null)
    {
        var book = await RequireOwnedBookAsync(bookId, cancellationToken);
        // Historical uploads could point several books at a single file. We
        // cannot know which original survived, so do not produce a misleading export.
        if (await _db.Books.IgnoreQueryFilters().AnyAsync(other =>
                other.Id != book.Id && other.OriginalFileKey == book.OriginalFileKey, cancellationToken))
            throw new ConflictException("فایل اصلی این کتاب با کتاب دیگری مشترک ثبت شده است و قابل اعتماد نیست. لطفاً فایل اصلی را از پشتیبان بررسی و بازیابی کنید.");

        var chapters = await _db.Chapters
            .AsNoTracking()
            .Where(chapter => chapter.BookId == bookId && chapter.ProcessingStatus == ChapterProcessingStatus.Ready)
            .OrderBy(chapter => chapter.Index)
            .Select(chapter => new
            {
                chapter.OriginalHtml,
                chapter.CurrentHtml,
                chapter.ElementMappingJson,
            })
            .ToListAsync(cancellationToken);

        var edits = new List<BookChunkEdit>();
        foreach (var chapter in chapters)
        {
            edits.Add(new BookChunkEdit(chapter.ElementMappingJson, ResolveEditorText(chapter.CurrentHtml ?? string.Empty)));
        }

        await using var stream = _storage.Open(book.OriginalFileKey!);
        cancellationToken.ThrowIfCancellationRequested();
        // The exporter validates the original before copying it; avoid an
        // unbounded pre-validation memory copy of legacy stored files.
        var content = _exporter.Export(stream, edits, bodyFont, headingFont);

        var safeTitle = string.Join('_', book.Title.Split(Path.GetInvalidFileNameChars(), StringSplitOptions.RemoveEmptyEntries));
        if (safeTitle.Length > 80)
        {
            safeTitle = safeTitle[..80];
        }

        return (content, $"{safeTitle}-ویرایش‌شده.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    /// <summary>
    /// تبدیل محتوای فصل به متن چندپاراگرافی برای خروجی Word.
    /// متن سادهٔ قدیمی یا HTML تک‌پاراگرافیِ ساخته‌شده از متن فصل، همان را با
    /// جداکننده‌های اصلی (<c>\n\n</c>) نگه می‌دارد؛ HTML ویرایش‌شده به متن پاراگراف‌ها تبدیل می‌شود.
    /// </summary>
    private static string ResolveEditorText(string html)
    {
        if (string.IsNullOrEmpty(html))
        {
            return string.Empty;
        }

        // HTML ساخته‌شده از متن فصل با یک پاراگراف بیرونی؛ برای حفظ مرزهای متن اصلی باز می‌شود.
        if (html.StartsWith("<p>", StringComparison.Ordinal) &&
            html.EndsWith("</p>", StringComparison.Ordinal) &&
            !html[3..^4].Contains('<'))
        {
            return html[3..^4];
        }

        // متن سادهٔ قدیمی (بدون هیچ برچسبی) جداکننده‌های خود را دارد و دست‌نخورده می‌ماند.
        return html.Contains('<') ? HtmlText.ToParagraphSeparatedPlainText(html) : html;
    }

    private async Task<Book> RequireOwnedBookAsync(Guid bookId, CancellationToken cancellationToken)
    {
        var book = await _db.Books
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);

        if (book is null || book.OwnerUserId != _currentUser.UserId)
        {
            // عدم افشای وجود کتابِ دیگران با همان خطای «یافت نشد».
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        }

        return book;
    }

    private Guid RequireUserId() =>
        _currentUser.UserId
            ?? throw new UnauthorizedAccessException("شناسایی کاربر انجام نشد.");

    private async Task<BookStatusDto> MapStatusWithChapterAsync(Book book, CancellationToken cancellationToken)
    {
        var status = MapStatus(book);
        if (book.LastOpenedAtUtc is null)
            return status;

        return status with { LastOpenedChapterId = await FindPositionChapterAsync(book, cancellationToken) };
    }

    private Task<Guid?> FindPositionChapterAsync(Book book, CancellationToken cancellationToken) =>
        _db.Chapters
            .Where(chapter => chapter.BookId == book.Id && chapter.Index == book.LastEditedChunkIndex)
            .Select(chapter => (Guid?)chapter.Id)
            .SingleOrDefaultAsync(cancellationToken);

    private static BookStatusDto MapStatus(Book book) => new(
        book.Id,
        book.Title,
        book.Status,
        book.TotalChunks,
        book.ProcessedChunks,
        book.TotalChunks == 0 ? 0 : (int)Math.Round(book.ProcessedChunks * 100.0 / book.TotalChunks),
        book.LastEditedChunkIndex,
        book.ErrorMessage,
        book.EditorCursorOffset,
        book.EditorScrollRatio,
        book.LastOpenedAtUtc);

    private static ChunkSuggestionDto MapSuggestion(Suggestion suggestion) => new(
        suggestion.Id,
        suggestion.Category,
        suggestion.Status,
        suggestion.Start,
        suggestion.End,
        suggestion.OriginalText,
        suggestion.SuggestedText,
        suggestion.Explanation);
}
