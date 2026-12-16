using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Application.Features.Books.Validators;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.Documents;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Tests.Fakes;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون‌های سرویس کتاب: تصمیم پیشنهاد، پیشرفت ویرایش و خروجی docx با حفظ ساختار.
/// </summary>
[TestClass]
public sealed class BookServiceTests
{
    private const string ParagraphSeparator = "\n\n";

    private static byte[] BuildDocx(Action<Body> build)
    {
        using var stream = new MemoryStream();
        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new DocumentFormat.OpenXml.Wordprocessing.Document(body);
            build(body);
            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    private static string CurrentUserId => "11111111-1111-1111-1111-111111111111";

    private static (BookService Service, AppDbContext Db, InMemoryBookFileStorage Storage) CreateService()
    {
        var db = TestDb.Create();
        var storage = new InMemoryBookFileStorage();
        var service = new BookService(
            db,
            new FakeCurrentUser(Guid.Parse(CurrentUserId)),
            new DateTimeService(),
            storage,
            new DocxBookExporter(),
            new BookProcessingChannel(),
            new UpdateProgressRequestValidator(), new UpdateEditorPositionRequestValidator());

        return (service, db, storage);
    }

    private static async Task<(Guid BookId, Guid ChunkId)> SeedChunkedBookAsync(
        AppDbContext db,
        InMemoryBookFileStorage storage,
        byte[] docx)
    {
        var bookId = Guid.NewGuid();
        var storagePath = storage.SaveBytes(bookId, docx);

        var book = new Book
        {
            Id = bookId,
            OwnerUserId = Guid.Parse(CurrentUserId),
            Title = "کتاب آزمایشی",
            OriginalFileKey = storagePath,
            OriginalFileName = "book.docx",
            TotalChunks = 1,
            ProcessedChunks = 1,
            Status = BookStatus.Ready
        };

        db.Books.Add(book);

        // متن چانک مطابق خروجی واقعی چانک‌بند: دو پاراگراف با جداکننده.
        var chapter = new Chapter
        {
            BookId = bookId,
            Index = 0,
            Title = "فصل آزمایشی",
            OriginalHtml = $"اين جملهٔ اول است.{ParagraphSeparator}كتاب در حال ویرایش است.",
            CurrentHtml = $"اين جملهٔ اول است.{ParagraphSeparator}كتاب در حال ویرایش است.",
            WordCount = 10,
            ProcessingStatus = ChapterProcessingStatus.Ready,
            ElementMappingJson = "[0,1]"
        };

        db.Chapters.Add(chapter);

        db.Suggestions.Add(new Suggestion
        {
            ChapterId = chapter.Id,
            Category = SuggestionCategory.Correctness,
            Status = SuggestionStatus.Pending,
            Start = 1,
            End = 2,
            OriginalText = "ي",
            SuggestedText = "ی",
            Explanation = "اصلاح حرف عربی."
        });

        db.Suggestions.Add(new Suggestion
        {
            ChapterId = chapter.Id,
            Category = SuggestionCategory.Correctness,
            Status = SuggestionStatus.Pending,
            Start = 20,
            End = 21,
            OriginalText = "ك",
            SuggestedText = "ک",
            Explanation = "اصلاح حرف عربی."
        });

        await db.SaveChangesAsync();
        return (book.Id, chapter.Id);
    }

    [TestMethod]
    public async Task Upload_TwoBooksBySameUser_KeepDistinctOriginalFiles()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var firstBytes = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب اول")))));
            var secondBytes = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب دوم")))));
            var first = await service.UploadAsync("اول.docx", firstBytes.Length, new MemoryStream(firstBytes));
            var second = await service.UploadAsync("دوم.docx", secondBytes.Length, new MemoryStream(secondBytes));
            var firstRecord = await db.Books.SingleAsync(book => book.Id == first.Id);
            var secondRecord = await db.Books.SingleAsync(book => book.Id == second.Id);
            Assert.AreNotEqual(firstRecord.OriginalFileKey, secondRecord.OriginalFileKey);
            using var a = new MemoryStream();
            using var b = new MemoryStream();
            storage.Open(firstRecord.OriginalFileKey!).CopyTo(a);
            storage.Open(secondRecord.OriginalFileKey!).CopyTo(b);
            CollectionAssert.AreEqual(firstBytes, a.ToArray());
            CollectionAssert.AreEqual(secondBytes, b.ToArray());
        }
    }

    [TestMethod]
    public async Task StyleGuide_IsBookScopedValidatedAndRejectsStaleRevision()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var (bookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("نمونه"))))));
            var defaults = await service.GetStyleGuideAsync(bookId);
            Assert.IsTrue(defaults.VirastarEnabled);
            Assert.IsTrue(defaults.CompoundsEnabled);
            Assert.AreEqual(0, defaults.ProtectedTerms.Count);
            var saved = await service.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(false, true, new[] { " نام خاص ", "نام خاص" }, defaults.Revision));
            Assert.AreNotEqual(defaults.Revision, saved.Revision);
            Assert.IsFalse(saved.VirastarEnabled);
            CollectionAssert.AreEqual(new[] { "نام خاص" }, saved.ProtectedTerms.ToArray());
            var (secondBookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب دوم"))))));
            var secondGuide = await service.GetStyleGuideAsync(secondBookId);
            Assert.IsTrue(secondGuide.VirastarEnabled);
            Assert.AreEqual(0, secondGuide.ProtectedTerms.Count);
            db.ChangeTracker.Clear();
            var loaded = await service.GetStyleGuideAsync(bookId);
            Assert.AreEqual(saved.Revision, loaded.Revision);
            CollectionAssert.AreEqual(new[] { "نام خاص" }, loaded.ProtectedTerms.ToArray());
            await Assert.ThrowsExceptionAsync<ConflictException>(() => service.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(true, true, Array.Empty<string>(), defaults.Revision)));
            await Assert.ThrowsExceptionAsync<ValidationException>(() => service.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(true, true, new[] { "دو\nخط" }, loaded.Revision)));
            var other = new BookService(db, new FakeCurrentUser(Guid.NewGuid()), new DateTimeService(), storage, new DocxBookExporter(), new BookProcessingChannel(), new UpdateProgressRequestValidator(), new UpdateEditorPositionRequestValidator());
            await Assert.ThrowsExceptionAsync<NotFoundException>(() => other.GetStyleGuideAsync(bookId));
            await Assert.ThrowsExceptionAsync<NotFoundException>(() => other.UpdateStyleGuideAsync(bookId, new UpdateBookStyleGuideRequest(true, true, Array.Empty<string>(), loaded.Revision)));
        }
    }

    [TestMethod]
    public async Task EditorPosition_IsValidatedSavedAndOfferedAsResumePoint()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var (bookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("نمونه"))))));
            Assert.IsNull(await service.GetResumePointAsync(), "پیش از بازکردن کتاب هیچ نقطهٔ ادامه‌ای نباید وجود داشته باشد.");

            var status = await service.UpdatePositionAsync(bookId, new UpdateEditorPositionRequest(0, 12, 0.5));
            Assert.AreEqual(12, status.EditorCursorOffset);
            Assert.AreEqual(0.5, status.EditorScrollRatio);
            Assert.IsNotNull(status.LastOpenedAtUtc);

            var point = await service.GetResumePointAsync();
            Assert.IsNotNull(point);
            Assert.AreEqual(bookId, point!.BookId);
            Assert.AreEqual(0, point.ChunkIndex);
            Assert.AreEqual("فصل آزمایشی", point.ChunkTitle);
            Assert.AreEqual(12, point.CursorOffset);
            Assert.AreEqual(0.5, point.ScrollRatio);
            Assert.AreEqual("کتاب آزمایشی", point.Title);

            await Assert.ThrowsExceptionAsync<ValidationException>(() =>
                service.UpdatePositionAsync(bookId, new UpdateEditorPositionRequest(1, 0, 0)));
            await Assert.ThrowsExceptionAsync<ValidationException>(() =>
                service.UpdatePositionAsync(bookId, new UpdateEditorPositionRequest(0, -1, 0)));
            await Assert.ThrowsExceptionAsync<ValidationException>(() =>
                service.UpdatePositionAsync(bookId, new UpdateEditorPositionRequest(0, 0, 1.5)));

            var other = new BookService(db, new FakeCurrentUser(Guid.NewGuid()), new DateTimeService(), storage, new DocxBookExporter(), new BookProcessingChannel(), new UpdateProgressRequestValidator(), new UpdateEditorPositionRequestValidator());
            await Assert.ThrowsExceptionAsync<NotFoundException>(() =>
                other.UpdatePositionAsync(bookId, new UpdateEditorPositionRequest(0, 0, 0)));
            Assert.IsNull(await other.GetResumePointAsync(), "نقطهٔ ادامهٔ هر کاربر فقط برای خودش است.");

            // کتابِ در سطل زباله نباید کاربر را به ادامهٔ کار دعوت کند.
            await service.DeleteAsync(bookId);
            Assert.IsNull(await service.GetResumePointAsync());
            await service.RestoreAsync(bookId);
            Assert.IsNotNull(await service.GetResumePointAsync());
        }
    }

    [TestMethod]
    public async Task LegacySuggestionDecisions_AreBlockedWithoutChangingAnyBookText()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var source = BuildDocx(body =>
            {
                body.Append(new Paragraph(new Run(new Text("اين جملهٔ اول است."))));
                body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));
            });
            var (bookId, chapterId) = await SeedChunkedBookAsync(db, storage, source);
            var chapter = await db.Chapters.SingleAsync(c => c.Id == chapterId);
            var suggestion = await db.Suggestions.FirstAsync(s => s.ChapterId == chapterId);

            // متن جاری فصل مستقیماً در همان موجودیت فصل ویرایش می‌شود؛ مسیر قدیمی
            // تصمیم پیشنهادها نباید هیچ متنی را تغییر دهد.
            chapter.CurrentHtml = "<p>ویرایش جدید</p><p>کتاب ویرایش شد.</p>";
            await db.SaveChangesAsync();

            foreach (var accept in new[] { true, false })
                await Assert.ThrowsExceptionAsync<ConflictException>(() => service.DecideSuggestionAsync(bookId, chapterId, suggestion.Id, accept));
            Assert.AreEqual(SuggestionStatus.Pending, suggestion.Status);
            Assert.AreEqual("<p>ویرایش جدید</p><p>کتاب ویرایش شد.</p>", chapter.CurrentHtml);
            var listed = (await service.GetChunksAsync(bookId)).Single();
            Assert.AreEqual("<p>ویرایش جدید</p><p>کتاب ویرایش شد.</p>", listed.EditedText);
            var (bytes, _, _) = await service.ExportAsync(bookId);
            using var output = new MemoryStream(bytes);
            using var word = WordprocessingDocument.Open(output, false);
            var paragraphs = word.MainDocumentPart!.Document!.Body!.Descendants<Paragraph>().ToList();
            Assert.AreEqual("ویرایش جدید", paragraphs[0].InnerText);
            Assert.AreEqual("کتاب ویرایش شد.", paragraphs[1].InnerText);
        }
    }

    [TestMethod]
    public async Task DecideSuggestion_WithForeignBook_ShouldThrowNotFound()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("اين است.")))));
        var (bookId, chapterId) = await SeedChunkedBookAsync(db, storage, docx);

        // کاربر دیگری سعی می‌کند به کتاب دسترسی پیدا کند.
        var service2 = new BookService(
            db,
            new FakeCurrentUser(Guid.NewGuid()),
            new DateTimeService(),
            storage,
            new DocxBookExporter(),
            new BookProcessingChannel(),
            new UpdateProgressRequestValidator(), new UpdateEditorPositionRequestValidator());

        var suggestion = await db.Suggestions.SingleAsync(s => s.ChapterId == chapterId && s.Start == 1);

        await Assert.ThrowsExceptionAsync<NotFoundException>(
            () => service2.DecideSuggestionAsync(bookId, chapterId, suggestion.Id, accept: true));
    }

    [TestMethod]
    public async Task UpdateProgress_WithOutOfRangeIndex_ShouldThrowValidation()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("اين است.")))));
        var (bookId, _) = await SeedChunkedBookAsync(db, storage, docx);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateProgressAsync(bookId, new(5)));

        var status = await service.UpdateProgressAsync(bookId, new(0));
        Assert.AreEqual(0, status.LastEditedChunkIndex);
    }

    [TestMethod]
    public async Task Export_ShouldReplaceOnlyEditedParagraphsAndKeepStructure()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body =>
        {
            // پاراگراف ویراستهٔ نخست با دو Run (بولد + عادی).
            var paragraph = new Paragraph();
            paragraph.Append(new Run(
                new RunProperties(new Bold()),
                new Text("اين") { Space = SpaceProcessingModeValues.Preserve }));
            paragraph.Append(new Run(new Text(" جملهٔ اول است.") { Space = SpaceProcessingModeValues.Preserve }));
            body.Append(paragraph);

            body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));

            // جدول و پاراگراف پایانی: پس از خروجی باید دست‌نخورده بمانند.
            var cell = new TableCell(new Paragraph(new Run(new Text("متن جدول"))));
            body.Append(new Table(new TableRow(cell)));
            body.Append(new Paragraph(new Run(new Text("پاراگراف پایانی دست‌نخورده."))));
        });
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        // متن جاری فصل، منبع خروجی است.
        var editableChapter = await db.Chapters.SingleAsync(c => c.Id == chunkId);
        editableChapter.CurrentHtml = "<p>این جملهٔ اول است.</p><p>کتاب در حال ویرایش است.</p>";
        await db.SaveChangesAsync();

        var (content, fileName, contentType) = await service.ExportAsync(bookId);

        Assert.IsTrue(fileName.EndsWith(".docx"));
        Assert.AreEqual("application/vnd.openxmlformats-officedocument.wordprocessingml.document", contentType);

        using var stream = new MemoryStream(content);
        using var package = WordprocessingDocument.Open(stream, false);
        var body = package.MainDocumentPart!.Document!.Body!;

        var paragraphs = body.Descendants<Paragraph>().ToList();

        // پاراگراف نخست: متن ویراسته در همان پاراگراف و قالب بولد نخستین Run حفظ شده است.
        Assert.AreEqual("این جملهٔ اول است.", paragraphs[0].InnerText);
        Assert.IsNotNull(paragraphs[0].Descendants<Run>().First().RunProperties?.Bold);

        // پاراگراف دوم: متن ویراستهٔ دوم.
        Assert.AreEqual("کتاب در حال ویرایش است.", paragraphs[1].InnerText);

        // جدول: متن آن عیناً مانده و ساختار جدول حفظ شده است.
        var table = body.Elements<Table>().Single();
        Assert.AreEqual("متن جدول", table.Descendants<Paragraph>().First().InnerText);
        Assert.AreEqual("متن جدول", paragraphs[2].InnerText);

        // پاراگراف پایانی: کاملاً دست‌خورده.
        Assert.AreEqual("پاراگراف پایانی دست‌نخورده.", paragraphs[3].InnerText);

        // هیچ پاراگرافی اضافه یا کم نشده باشد.
        Assert.AreEqual(4, paragraphs.Count);
    }

    [TestMethod]
    public async Task Export_SharedLegacyOriginalPath_IsRejectedEvenWhenOtherBookIsInTrash()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var (bookId, _) = await SeedChunkedBookAsync(db, storage, BuildDocx(body => body.Append(new Paragraph(new Run(new Text("کتاب"))))));
            var book = await db.Books.SingleAsync(item => item.Id == bookId);
            db.Books.Add(new Book
            {
                OwnerUserId = book.OwnerUserId, Title = "کتاب دیگر", OriginalFileKey = book.OriginalFileKey,
                OriginalFileName = "other.docx", IsDeleted = true, Status = BookStatus.Ready
            });
            await db.SaveChangesAsync();
            await Assert.ThrowsExceptionAsync<ConflictException>(() => service.ExportAsync(bookId));
        }
    }

    [TestMethod]
    public async Task Export_EditorParagraphCountChange_ReturnsErrorWithoutChangingBook()
    {
        var (service, db, storage) = CreateService();
        using (db)
        {
            var source = BuildDocx(body => { body.Append(new Paragraph(new Run(new Text("اول")))); body.Append(new Paragraph(new Run(new Text("دوم")))); });
            var (bookId, chapterId) = await SeedChunkedBookAsync(db, storage, source);
            var html = "<p>اول</p><p>دوم</p><p>بند جدید</p>";
            var editableChapter = await db.Chapters.SingleAsync(c => c.Id == chapterId);
            editableChapter.CurrentHtml = html;
            await db.SaveChangesAsync();
            await Assert.ThrowsExceptionAsync<ConflictException>(() => service.ExportAsync(bookId));
            Assert.AreEqual(html, (await db.Chapters.SingleAsync(c => c.Id == chapterId)).CurrentHtml);
        }
    }

    [TestMethod]
    public async Task Export_WithUnchangedChunk_ShouldLeaveParagraphRunsUntouched()
    {
        var (service, db, storage) = CreateService();
        var docx = BuildDocx(body =>
        {
            body.Append(new Paragraph(new Run(new Text("اين جملهٔ اول است."))));
            body.Append(new Paragraph(new Run(new Text("كتاب در حال ویرایش است."))));
        });
        var (bookId, chunkId) = await SeedChunkedBookAsync(db, storage, docx);

        // No edit has been made; original text should remain unchanged.

        var (content, _, _) = await service.ExportAsync(bookId);

        using var stream = new MemoryStream(content);
        using var package = WordprocessingDocument.Open(stream, false);
        var paragraphs = package.MainDocumentPart!.Document!.Body!.Descendants<Paragraph>().ToList();

        Assert.AreEqual("اين جملهٔ اول است.", paragraphs[0].InnerText);
        Assert.AreEqual("كتاب در حال ویرایش است.", paragraphs[1].InnerText);
    }
}
