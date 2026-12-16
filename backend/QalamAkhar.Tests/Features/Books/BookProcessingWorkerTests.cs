using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.BackgroundProcessing;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Tests.Fakes;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// ذخیره‌ساز آزمایشی کتاب در حافظه (جایگزین LocalBookFileStorage).
/// </summary>
internal sealed class InMemoryBookFileStorage : IBookFileStorage
{
    private readonly Dictionary<string, byte[]> _files = [];

    public string Save(Guid bookId, string fileName, Stream content, CancellationToken cancellationToken = default)
    {
        using var buffer = new MemoryStream();
        content.CopyTo(buffer);
        return SaveBytes(bookId, buffer.ToArray());
    }

    public string SaveBytes(Guid bookId, byte[] bytes)
    {
        var path = $"mem://{bookId}.docx";
        _files[path] = bytes;
        return path;
    }

    public Stream Open(string storedPath) =>
        _files.TryGetValue(storedPath, out var bytes)
            ? new MemoryStream(bytes, writable: false)
            : throw new FileNotFoundException(storedPath);

    public void Delete(string storedPath) => _files.Remove(storedPath);
}

/// <summary>
/// آزمون‌های کارگر پردازش کتاب: چانک‌بندی، ساخت فصل‌ها، بازیابی راه‌اندازی و شکست.
/// </summary>
[TestClass]
public sealed class BookProcessingWorkerTests
{
    private const string SampleBookText = "اين فصل اول است. كتاب نمی خواهد بماند.";

    private static byte[] BuildSimpleDocx()
    {
        using var stream = new MemoryStream();
        using (var package = DocumentFormat.OpenXml.Packaging.WordprocessingDocument.Create(
                   stream, DocumentFormat.OpenXml.WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new DocumentFormat.OpenXml.Wordprocessing.Body();
            mainPart.Document = new DocumentFormat.OpenXml.Wordprocessing.Document(body);

            var heading = new DocumentFormat.OpenXml.Wordprocessing.Paragraph(
                new DocumentFormat.OpenXml.Wordprocessing.ParagraphProperties(
                    new DocumentFormat.OpenXml.Wordprocessing.ParagraphStyleId { Val = "Heading1" }),
                new DocumentFormat.OpenXml.Wordprocessing.Run(
                    new DocumentFormat.OpenXml.Wordprocessing.Text("فصل آزمایشی")));
            body.Append(heading);
            body.Append(new DocumentFormat.OpenXml.Wordprocessing.Paragraph(
                new DocumentFormat.OpenXml.Wordprocessing.Run(
                    new DocumentFormat.OpenXml.Wordprocessing.Text(SampleBookText))));

            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    /// <summary>ساخت کتاب آپلودشده، به‌همراه یک فصل آمادهٔ پردازش در صورت درخواست.</summary>
    private static Guid SeedUploadedBook(AppDbContext db, bool withChapter = true)
    {
        var bookId = Guid.NewGuid();
        var book = new Book
        {
            Id = bookId,
            OwnerUserId = Guid.NewGuid(),
            Title = "کتاب آزمایشی",
            OriginalFileKey = $"mem://{bookId}.docx",
            OriginalFileName = "book.docx",
            Status = BookStatus.Uploaded,
            TotalChunks = withChapter ? 1 : 0
        };

        if (withChapter)
        {
            book.Chapters.Add(new Chapter
            {
                Index = 0,
                Title = "فصل آزمایشی",
                OriginalHtml = "این فصل آزمایشی است.",
                CurrentHtml = "این فصل آزمایشی است.",
                ElementMappingJson = "[1]",
                WordCount = 0,
                ProcessingStatus = ChapterProcessingStatus.Pending
            });
        }

        db.Books.Add(book);
        db.SaveChanges();
        return bookId;
    }

    private static BookProcessingWorker CreateWorker(
        AppDbContext db,
        InMemoryBookFileStorage storage) =>
        new(
            new BookProcessingChannel(),
            new TestScopeFactory(db),
            new DocxBookChunker(),
            storage,
            NullLogger<BookProcessingWorker>.Instance);

    [TestMethod]
    public async Task ProcessAsync_SharedOriginalFile_MustNotProcessWrongBook()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db, withChapter: false);
        var book = await db.Books.SingleAsync(b => b.Id == bookId);
        db.Books.Add(new Book
        {
            OwnerUserId = book.OwnerUserId,
            Title = "کتاب دیگر",
            OriginalFileName = "other.docx",
            OriginalFileKey = book.OriginalFileKey,
            IsDeleted = true
        });
        await db.SaveChangesAsync();
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());

        await CreateWorker(db, storage).ProcessAsync(bookId);

        Assert.AreEqual(BookStatus.Failed, book.Status);
        StringAssert.Contains(book.ErrorMessage!, "مشترک");
        Assert.AreEqual(0, await db.Chapters.CountAsync(c => c.BookId == bookId));
    }

    [TestMethod]
    public async Task ProcessAsync_WithUploadedBook_ShouldCreateReadyChaptersWithoutBackendSuggestions()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage);

        await worker.ProcessAsync(bookId);

        var book = await db.Books.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookStatus.Ready, book.Status);
        Assert.AreEqual(1, book.TotalChunks);
        Assert.AreEqual(1, book.ProcessedChunks);
        Assert.IsNull(book.ErrorMessage);

        var chapter = await db.Chapters.SingleAsync(c => c.BookId == bookId);
        Assert.AreEqual(0, chapter.Index);
        Assert.AreEqual("فصل آزمایشی", chapter.Title);
        Assert.AreEqual(ChapterProcessingStatus.Ready, chapter.ProcessingStatus);
        Assert.IsTrue(chapter.CurrentHtml.Length > 0);
        Assert.AreEqual(chapter.OriginalHtml, chapter.CurrentHtml);
        Assert.IsTrue(chapter.WordCount > 0);

        Assert.AreEqual(0, await db.Suggestions.CountAsync(s => s.ChapterId == chapter.Id));
    }

    [TestMethod]
    public async Task ProcessAsync_WithChunking_ShouldBuildOneChapterPerDocxSection()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db, withChapter: false);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());

        await CreateWorker(db, storage).ProcessAsync(bookId);

        var book = await db.Books.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookStatus.Ready, book.Status);
        Assert.AreEqual(1, book.TotalChunks);

        var chapter = await db.Chapters.SingleAsync(c => c.BookId == bookId);
        Assert.AreEqual(0, chapter.Index);
        Assert.AreEqual("فصل آزمایشی", chapter.Title);
        Assert.AreEqual(ChapterProcessingStatus.Ready, chapter.ProcessingStatus);
        StringAssert.Contains(chapter.OriginalHtml, "فصل اول");
        Assert.IsFalse(string.IsNullOrWhiteSpace(chapter.ElementMappingJson));
    }

    [TestMethod]
    public async Task StartAsyncRecovery_WithInterruptedChapter_ShouldResetStuckChapterAndFinish()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage);

        // شبیه‌سازی قطعی در میانهٔ پردازش فصل: فصل در وضعیت Processing مانده است.
        var chapter = await db.Chapters.SingleAsync(c => c.BookId == bookId);
        chapter.ProcessingStatus = ChapterProcessingStatus.Processing;
        await db.SaveChangesAsync();

        await worker.RecoverInterruptedAsync();

        var recovered = await db.Chapters.SingleAsync(c => c.Id == chapter.Id);
        Assert.AreEqual(ChapterProcessingStatus.Pending, recovered.ProcessingStatus);

        // پس از بازیابی، پردازش باید ادامه یابد و کتاب آماده شود.
        await worker.ProcessAsync(bookId);

        var finished = await db.Books.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookStatus.Ready, finished.Status);
        Assert.AreEqual(1, finished.ProcessedChunks);
        Assert.AreEqual(1, finished.TotalChunks);
    }

    [TestMethod]
    public async Task StartAsyncRecovery_WithInterruptedChunking_ShouldDeletePartialChaptersAndRebuild()
    {
        using var db = TestDb.Create();
        var bookId = SeedUploadedBook(db);
        var storage = new InMemoryBookFileStorage();
        storage.SaveBytes(bookId, BuildSimpleDocx());
        var worker = CreateWorker(db, storage);

        // شبیه‌سازی قطعی در میان چانک‌بندی: کتاب در Processing مانده است.
        var book = await db.Books.SingleAsync(b => b.Id == bookId);
        book.Status = BookStatus.Processing;
        await db.SaveChangesAsync();

        await worker.RecoverInterruptedAsync();

        var recoveredBook = await db.Books.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookStatus.Uploaded, recoveredBook.Status);
        Assert.AreEqual(0, recoveredBook.TotalChunks);
        Assert.AreEqual(0, await db.Chapters.CountAsync(c => c.BookId == bookId));

        // پردازش دوباره باید چانک‌بندی را از نو انجام دهد.
        await worker.ProcessAsync(bookId);

        var finished = await db.Books.SingleAsync(b => b.Id == bookId);
        Assert.AreEqual(BookStatus.Ready, finished.Status);
        Assert.AreEqual(1, finished.TotalChunks);
        Assert.AreEqual(1, await db.Chapters.CountAsync(c => c.BookId == bookId));
    }
}
