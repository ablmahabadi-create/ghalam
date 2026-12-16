using Microsoft.EntityFrameworkCore;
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

    [TestMethod]
    public async Task DecideSuggestion_StaleRevision_RejectsAcceptAndDismiss()
    {
        using var db = TestDb.Create();
        var (book, chapter, suggestion) = await SeedSuggestionAsync(db, currentRevisionId: Guid.NewGuid(), suggestionRevisionId: Guid.NewGuid());
        var service = CreateService(db, Guid.Parse(UserId));

        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.DecideSuggestionAsync(book.Id, chapter.Id, suggestion.Id, true, new ChapterSuggestionDecisionRequest("<p>تغییر</p>", chapter.CurrentRevisionId)));
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.DecideSuggestionAsync(book.Id, chapter.Id, suggestion.Id, false, new ChapterSuggestionDecisionRequest()));
    }

    [TestMethod]
    public async Task DecideSuggestion_Accept_RequiresExpectedRevision()
    {
        using var db = TestDb.Create();
        var current = Guid.NewGuid();
        var (book, chapter, suggestion) = await SeedSuggestionAsync(db, currentRevisionId: current, suggestionRevisionId: current);
        var service = CreateService(db, Guid.Parse(UserId));

        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.DecideSuggestionAsync(book.Id, chapter.Id, suggestion.Id, true, new ChapterSuggestionDecisionRequest("<p>تغییر</p>", null)));
        await Assert.ThrowsExceptionAsync<ConflictException>(() =>
            service.DecideSuggestionAsync(book.Id, chapter.Id, suggestion.Id, true, new ChapterSuggestionDecisionRequest("<p>تغییر</p>", Guid.NewGuid())));
    }

    [TestMethod]
    public async Task DecideSuggestion_Accept_CreatesRevisionAndMarksAccepted()
    {
        using var db = TestDb.Create();
        var current = Guid.NewGuid();
        var (book, chapter, suggestion) = await SeedSuggestionAsync(db, currentRevisionId: current, suggestionRevisionId: current);
        var service = CreateService(db, Guid.Parse(UserId));

        var decision = await service.DecideSuggestionAsync(book.Id, chapter.Id, suggestion.Id, true, new ChapterSuggestionDecisionRequest("<p>متن اصلاح‌شده</p>", current));

        Assert.AreEqual(SuggestionStatus.Accepted, decision.Status);
        Assert.IsNotNull(decision.CurrentRevisionId);
        Assert.AreNotEqual(current, decision.CurrentRevisionId);
        var revision = await db.ChapterRevisions.SingleAsync(item => item.Id == decision.CurrentRevisionId);
        Assert.AreEqual(ChapterRevisionReason.Accept, revision.Reason);
        Assert.AreEqual("<p>متن اصلاح‌شده</p>", revision.Html);
        Assert.AreEqual(current, revision.ParentRevisionId);
    }

    [TestMethod]
    public async Task DecideSuggestion_Dismiss_MarksDismissedWithoutNewRevision()
    {
        using var db = TestDb.Create();
        var current = Guid.NewGuid();
        var (book, chapter, suggestion) = await SeedSuggestionAsync(db, currentRevisionId: current, suggestionRevisionId: current);
        var service = CreateService(db, Guid.Parse(UserId));

        var decision = await service.DecideSuggestionAsync(book.Id, chapter.Id, suggestion.Id, false, new ChapterSuggestionDecisionRequest());

        Assert.AreEqual(SuggestionStatus.Dismissed, decision.Status);
        Assert.AreEqual(current, decision.CurrentRevisionId);
        Assert.AreEqual(0, db.ChapterRevisions.Count());
    }

    [TestMethod]
    public async Task AnalyzeAsync_ReturnsCurrentRevisionAndClearsPendingSuggestions()
    {
        using var db = TestDb.Create();
        var current = Guid.NewGuid();
        var (book, chapter, _) = await SeedSuggestionAsync(db, currentRevisionId: current, suggestionRevisionId: current);
        var service = CreateService(db, Guid.Parse(UserId));

        var analysis = await service.AnalyzeAsync(book.Id, chapter.Id);

        Assert.AreEqual(current, analysis.CurrentRevisionId);
        Assert.AreEqual(0, analysis.Suggestions.Count);
        Assert.AreEqual(0, db.Suggestions.Count());
    }

    private static async Task<(Book Book, Chapter Chapter, Suggestion Suggestion)> SeedSuggestionAsync(AppDbContext db, Guid currentRevisionId, Guid suggestionRevisionId)
    {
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
            CurrentRevisionId = currentRevisionId,
            ProcessingStatus = ChapterProcessingStatus.Ready
        };
        var suggestion = new Suggestion
        {
            ChapterId = chapter.Id,
            RevisionId = suggestionRevisionId,
            Category = SuggestionCategory.Correctness,
            Severity = SuggestionSeverity.High,
            Start = 0,
            End = 3,
            OriginalText = "متن",
            SuggestedText = "متن",
            Explanation = "توضیح",
            Status = SuggestionStatus.Pending,
            Source = SuggestionSource.Rule,
            RuleId = "R1"
        };
        db.Books.Add(book);
        db.Chapters.Add(chapter);
        db.Suggestions.Add(suggestion);
        await db.SaveChangesAsync();
        return (book, chapter, suggestion);
    }

    private static ChapterService CreateService(AppDbContext db, Guid userId) =>
        new(db, new FakeCurrentUser(userId));
}
