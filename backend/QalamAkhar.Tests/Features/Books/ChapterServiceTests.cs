using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Tests.Fakes;

namespace QalamAkhar.Tests.Features.Books;

[TestClass]
public sealed class ChapterServiceTests
{
    private const string UserId = "11111111-1111-1111-1111-111111111111";

    [TestMethod]
    public async Task SaveAsync_CreatesRevisionAndAdvancesCurrentRevision()
    {
        using var db = TestDb.Create();
        var userId = Guid.Parse(UserId);
        var book = new Book
        {
            OwnerUserId = userId,
            Title = "کتاب آزمون",
            OriginalFileKey = "book.docx",
            OriginalFileName = "book.docx",
            Status = BookStatus.Ready
        };
        var chapter = new Chapter
        {
            BookId = book.Id,
            Index = 0,
            Title = "فصل اول",
            OriginalHtml = "<p>متن اصلی</p>",
            CurrentHtml = "<p>متن اصلی</p>",
            ProcessingStatus = ChapterProcessingStatus.Ready
        };
        db.Books.Add(book);
        db.Chapters.Add(chapter);
        await db.SaveChangesAsync();

        var service = CreateService(db, userId);
        var saved = await service.SaveAsync(book.Id, chapter.Id, new SaveChapterRequest("<p>متن ویرایش‌شده</p>", null));

        Assert.AreNotEqual(Guid.Empty, saved.Chapter.CurrentRevisionId);
        Assert.AreEqual("<p>متن ویرایش‌شده</p>", saved.CurrentHtml);
        Assert.AreEqual(1, saved.Revisions.Count);
        Assert.AreEqual("متن ویرایش‌شده", saved.Revisions[0].PlainText);
        Assert.AreEqual(ChapterRevisionReason.Save, saved.Revisions[0].Reason);
    }

    [TestMethod]
    public async Task SaveAsync_RejectsStaleRevision()
    {
        using var db = TestDb.Create();
        var userId = Guid.Parse(UserId);
        var book = new Book
        {
            OwnerUserId = userId,
            Title = "کتاب آزمون",
            OriginalFileKey = "book.docx",
            OriginalFileName = "book.docx",
            Status = BookStatus.Ready
        };
        var chapter = new Chapter
        {
            BookId = book.Id,
            Index = 0,
            Title = "فصل اول",
            OriginalHtml = "<p>متن اصلی</p>",
            CurrentHtml = "<p>متن اصلی</p>",
            CurrentRevisionId = Guid.NewGuid()
        };
        db.Books.Add(book);
        db.Chapters.Add(chapter);
        await db.SaveChangesAsync();

        var service = CreateService(db, userId);
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.SaveAsync(book.Id, chapter.Id, new SaveChapterRequest("<p>تغییر</p>", Guid.NewGuid())));
    }

    [TestMethod]
    public async Task RestoreRevisionAsync_RejectsStaleCurrentRevision()
    {
        using var db = TestDb.Create();
        var userId = Guid.Parse(UserId);
        var book = new Book
        {
            OwnerUserId = userId,
            Title = "Test book",
            OriginalFileKey = "book.docx",
            OriginalFileName = "book.docx",
            Status = BookStatus.Ready
        };
        var chapter = new Chapter
        {
            BookId = book.Id,
            Index = 0,
            Title = "Chapter 1",
            OriginalHtml = "<p>original</p>",
            CurrentHtml = "<p>current</p>",
            CurrentRevisionId = Guid.NewGuid()
        };
        db.Books.Add(book);
        db.Chapters.Add(chapter);
        await db.SaveChangesAsync();

        var service = CreateService(db, userId);
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.RestoreRevisionAsync(book.Id, chapter.Id, Guid.NewGuid(), Guid.NewGuid()));
    }

    private static ChapterService CreateService(AppDbContext db, Guid userId) =>
        new(db, new FakeCurrentUser(userId));
}
