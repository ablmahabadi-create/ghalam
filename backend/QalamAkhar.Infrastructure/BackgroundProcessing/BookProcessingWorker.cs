using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Infrastructure.BackgroundProcessing;

/// <summary>
/// سرویس پس‌زمینهٔ پردازش کتاب‌ها با صف Channel و تک‌خواننده.
/// در StartAsync بازیابی راه‌اندازی انجام می‌شود: چانک‌های گیرکرده در وضعیت Processing
/// به Pending برمی‌گردند، چانک‌های ناقص کتاب‌های Chunking حذف می‌شوند و همهٔ کتاب‌های
/// نیمه‌کاره (Uploaded/Chunking/Processing) دوباره در صف قرار می‌گیرند.
/// پردازش هر چانک در یک ذخیره‌سازی اتمیک انجام می‌شود: وضعیت Completed چانک،
/// پیشنهادهای تولیدشده و افزایش ProcessedChunks کتاب در یک تراکنش ثبت می‌گردند.
/// </summary>
public sealed class BookProcessingWorker : BackgroundService
{
    private readonly BookProcessingChannel _channel;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IBookChunker _chunker;
    private readonly IBookFileStorage _storage;
    private readonly ILogger<BookProcessingWorker> _logger;

    public BookProcessingWorker(
        BookProcessingChannel channel,
        IServiceScopeFactory scopeFactory,
        IBookChunker chunker,
        IBookFileStorage storage,
        ILogger<BookProcessingWorker> logger)
    {
        _channel = channel;
        _scopeFactory = scopeFactory;
        _chunker = chunker;
        _storage = storage;
        _logger = logger;
    }

    /// <summary>اجرای بازیابی راه‌اندازی پیش از آغاز حلقهٔ مصرف صف.</summary>
    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        await RecoverInterruptedAsync(cancellationToken);
        await base.StartAsync(cancellationToken);
    }

    /// <inheritdoc />
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var bookId in _channel.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await ProcessAsync(bookId, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                _logger.LogError(exception, "پردازش کتاب {BookId} با خطای غیرمنتظره متوقف شد.", bookId);
            }
        }
    }

    /// <summary>
    /// بازیابی کتاب‌های نیمه‌کاره پس از قطعی فرآیند (Idempotent).
    /// </summary>
    public async Task RecoverInterruptedAsync(CancellationToken cancellationToken = default)
    {
        await using var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

        // بخش‌های گیرکرده در Processing هرگز به Ready نرسیده‌اند؛ به Pending برمی‌گردند.
        var stuckChapters = await db.Chapters
            .Where(c => c.ProcessingStatus == ChapterProcessingStatus.Processing)
            .ToListAsync(cancellationToken);

        foreach (var chapter in stuckChapters)
        {
            chapter.ProcessingStatus = ChapterProcessingStatus.Pending;
        }

        var interruptedBooks = await db.Books
            .Where(b => b.Status == BookStatus.Uploaded ||
                        b.Status == BookStatus.Processing)
            .ToListAsync(cancellationToken);

        foreach (var book in interruptedBooks)
        {
            if (book.Status == BookStatus.Processing)
            {
                // چانک‌بندی اتمیک است؛ اگر شکسته باشد بخش‌های ناقص حذف و از نو ساخته می‌شوند.
                var partialChapters = await db.Chapters
                    .Where(c => c.BookId == book.Id)
                    .ToListAsync(cancellationToken);

                db.Chapters.RemoveRange(partialChapters);
                book.TotalChunks = 0;
                book.ProcessedChunks = 0;
                book.Status = BookStatus.Uploaded;
            }
        }

        await db.SaveChangesAsync(cancellationToken);

        foreach (var book in interruptedBooks)
        {
            _logger.LogInformation(
                "کتاب {BookId} با وضعیت {Status} برای ادامهٔ پردازش دوباره در صف قرار گرفت.",
                book.Id,
                book.Status);

            _channel.Writer.TryWrite(book.Id);
        }

        if (stuckChapters.Count > 0)
        {
            _logger.LogInformation("{Count} بخش گیرکرده در وضعیت Processing به Pending برگردانده شد.", stuckChapters.Count);
        }
    }

    /// <summary>پردازش کامل یک کتاب: چانک‌بندی در صورت نیاز و پردازش چانک‌های در انتظار.</summary>
    public async Task ProcessAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        await using var scope = _scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IApplicationDbContext>();

        var book = await db.Books
            .Include(b => b.Chapters)
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);

        if (book is null || book.Status is BookStatus.Ready or BookStatus.Failed)
        {
            return;
        }

        if (book.TotalChunks == 0 || book.Chapters.Count == 0)
        {
            await ChunkAsync(book, db, cancellationToken);
            if (book.Status is BookStatus.Failed)
            {
                return;
            }
        }

        var pendingChapters = await db.Chapters
            .Where(c => c.BookId == bookId && c.ProcessingStatus == ChapterProcessingStatus.Pending)
            .OrderBy(c => c.Index)
            .ToListAsync(cancellationToken);

        foreach (var chapter in pendingChapters)
        {
            cancellationToken.ThrowIfCancellationRequested();

            // علامت‌گذاری Processing پیش از کار سنگین؛ در صورت قطعی، بازیابی به Pending برمی‌گرداند.
            chapter.ProcessingStatus = ChapterProcessingStatus.Processing;
            await db.SaveChangesAsync(cancellationToken);

            try
            {
                // متن ویراسته آغازاً همان متن اصلی است؛ با پذیرش پیشنهادها بازسازی می‌شود.
                chapter.WordCount = chapter.WordCount > 0 ? chapter.WordCount : CountWords(chapter.OriginalHtml);
                chapter.ProcessingStatus = ChapterProcessingStatus.Ready;

                // تراکنش اتمیک: Ready بخش و افزایش ProcessedChunks کتاب همیشه با هم.
                book.ProcessedChunks++;
                await db.SaveChangesAsync(cancellationToken);

                _logger.LogInformation(
                    "بخش {ChapterIndex} کتاب {BookId} برای ویرایش آماده شد.",
                    chapter.Index,
                    bookId);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                chapter.ProcessingStatus = ChapterProcessingStatus.Failed;
                book.Status = BookStatus.Failed;
                book.ErrorMessage = "پردازش بخش با خطا مواجه شد: " + exception.Message;
                await db.SaveChangesAsync(cancellationToken);

                _logger.LogError(exception, "پردازش بخش {ChapterIndex} کتاب {BookId} شکست خورد.", chapter.Index, bookId);
                return;
            }
        }

        var remaining = await db.Chapters
            .CountAsync(c => c.BookId == bookId &&
                (c.ProcessingStatus == ChapterProcessingStatus.Pending || c.ProcessingStatus == ChapterProcessingStatus.Processing), cancellationToken);

        // کتاب‌هایی که فصل‌هایشان از قبل ساخته شده (مثلاً مهاجرت داده) وضعیت
        // Uploaded دارند و از مسیر ChunkAsync نمی‌گذرند؛ اینجا هم باید آماده شوند.
        if (remaining == 0 && book.Status is BookStatus.Processing or BookStatus.Uploaded)
        {
            book.Status = BookStatus.Ready;
            book.ErrorMessage = null;
            await db.SaveChangesAsync(cancellationToken);

            _logger.LogInformation("کتاب {BookId} آمادهٔ ویرایش شد ({Total} بخش).", bookId, book.TotalChunks);
        }
    }

    private async Task ChunkAsync(Book book, IApplicationDbContext db, CancellationToken cancellationToken)
    {
        book.Status = BookStatus.Processing;
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            if (await db.Books.IgnoreQueryFilters().AnyAsync(other =>
                    other.Id != book.Id && other.OriginalFileKey == book.OriginalFileKey, cancellationToken))
                throw new InvalidOperationException("فایل اصلی با کتاب دیگری مشترک است؛ برای جلوگیری از پردازش کتاب اشتباه، پشتیبان فایل را بررسی کنید.");
            await using var stream = _storage.Open(book.OriginalFileKey!);
            var result = _chunker.Chunk(stream);

            foreach (var draft in result.Chunks)
            {
                var html = HtmlText.FromPlainText(draft.Text);
                db.Chapters.Add(new Chapter
                {
                    BookId = book.Id,
                    Index = draft.ChunkIndex,
                    Title = draft.ChapterTitle,
                    OriginalHtml = html,
                    CurrentHtml = html,
                    WordCount = draft.WordCount,
                    ProcessingStatus = ChapterProcessingStatus.Pending,
                    ElementMappingJson = draft.ElementMappingJson
                });
            }

            book.TotalChunks = result.Chunks.Count;
            book.Status = BookStatus.Processing;
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            book.Status = BookStatus.Failed;
            book.ErrorMessage = "چانک‌بندی کتاب با خطا مواجه شد: " + exception.Message;
            await db.SaveChangesAsync(cancellationToken);

            _logger.LogError(exception, "چانک‌بندی کتاب {BookId} شکست خورد.", book.Id);
        }
    }

    private static int CountWords(string text) =>
        string.IsNullOrWhiteSpace(text) ? 0 : text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
}
