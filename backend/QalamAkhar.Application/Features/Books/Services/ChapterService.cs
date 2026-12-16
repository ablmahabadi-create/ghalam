using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.Services;

public sealed class ChapterService : IChapterService
{
    private readonly IApplicationDbContext _db;
    private readonly ICurrentUserService _currentUser;

    public ChapterService(IApplicationDbContext db, ICurrentUserService currentUser)
    {
        _db = db;
        _currentUser = currentUser;
    }

    public async Task<IReadOnlyList<ChapterSummaryDto>> ListAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        await RequireOwnedBookAsync(bookId, cancellationToken);
        var chapters = await _db.Chapters.AsNoTracking()
            .Where(chapter => chapter.BookId == bookId)
            .OrderBy(chapter => chapter.Index)
            .ToListAsync(cancellationToken);
        return chapters.Select(MapSummary).ToList();
    }

    public async Task<ChapterDetailDto> GetAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken = default)
    {
        var chapter = await LoadChapterAsync(bookId, chapterId, cancellationToken);
        var revisions = await _db.ChapterRevisions.AsNoTracking()
            .Where(revision => revision.ChapterId == chapter.Id)
            .OrderByDescending(revision => revision.CreatedAt)
            .Take(100)
            .ToListAsync(cancellationToken);
        return MapDetail(chapter, revisions);
    }

    public async Task<ChapterDetailDto> SaveAsync(Guid bookId, Guid chapterId, SaveChapterRequest request, CancellationToken cancellationToken = default)
    {
        if (request.Html is null || request.Html.Length > 2_000_000)
            throw new ValidationException("محتوای فصل نامعتبر است یا از حد مجاز بزرگ‌تر است.");

        var chapter = await LoadChapterAsync(bookId, chapterId, cancellationToken);
        if (chapter.CurrentRevisionId != request.ExpectedRevisionId)
            throw new ConflictException("فصل پس از آخرین باری که خوانده‌اید تغییر کرده است؛ نسخهٔ سرور را بررسی کنید.");

        var plainText = HtmlText.ToPlainText(request.Html);
        var revision = new ChapterRevision
        {
            ChapterId = chapter.Id,
            Html = request.Html,
            PlainText = plainText,
            CreatedByUserId = RequireUserId(),
            Reason = ChapterRevisionReason.Save,
            ParentRevisionId = chapter.CurrentRevisionId
        };
        _db.ChapterRevisions.Add(revision);
        chapter.CurrentHtml = request.Html;
        chapter.CurrentRevisionId = revision.Id;
        chapter.WordCount = plainText.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        if (!string.IsNullOrWhiteSpace(request.Title))
            chapter.Title = request.Title.Trim();

        await _db.SaveChangesAsync(cancellationToken);
        return await GetAsync(bookId, chapterId, cancellationToken);
    }

    public async Task<IReadOnlyList<ChapterRevisionDto>> ListRevisionsAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken = default)
    {
        var chapter = await LoadChapterAsync(bookId, chapterId, cancellationToken);
        var revisions = await _db.ChapterRevisions.AsNoTracking()
            .Where(revision => revision.ChapterId == chapter.Id)
            .OrderByDescending(revision => revision.CreatedAt)
            .Take(100)
            .ToListAsync(cancellationToken);
        return revisions.Select(MapRevision).ToList();
    }

    public async Task<ChapterDetailDto> RestoreRevisionAsync(Guid bookId, Guid chapterId, Guid revisionId, Guid? expectedRevisionId, CancellationToken cancellationToken = default)
    {
        var chapter = await LoadChapterAsync(bookId, chapterId, cancellationToken);
        if (chapter.CurrentRevisionId != expectedRevisionId)
            throw new ConflictException("نسخهٔ فصل پس از آخرین بار مشاهده تغییر کرده است؛ نسخهٔ فعلی را دوباره بارگیری کنید.");
        var selected = await _db.ChapterRevisions.AsNoTracking()
            .SingleOrDefaultAsync(revision => revision.Id == revisionId && revision.ChapterId == chapter.Id, cancellationToken)
            ?? throw new NotFoundException("نسخهٔ فصل پیدا نشد.");

        var revision = new ChapterRevision
        {
            ChapterId = chapter.Id,
            Html = selected.Html,
            PlainText = GetRevisionPlainText(selected),
            CreatedByUserId = RequireUserId(),
            Reason = ChapterRevisionReason.Restore,
            ParentRevisionId = chapter.CurrentRevisionId
        };
        _db.ChapterRevisions.Add(revision);
        chapter.CurrentHtml = revision.Html;
        chapter.CurrentRevisionId = revision.Id;
        chapter.WordCount = revision.PlainText.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
        await _db.SaveChangesAsync(cancellationToken);
        return await GetAsync(bookId, chapterId, cancellationToken);
    }

    public async Task<ChapterAnalysisDto> AnalyzeAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken = default)
    {
        var chapter = await LoadChapterAsync(bookId, chapterId, cancellationToken);
        var plainText = HtmlText.ToPlainText(chapter.CurrentHtml);

        // Remove existing pending suggestions before re-analysis.
        var existing = await _db.Suggestions
            .Where(suggestion => suggestion.ChapterId == chapter.Id && suggestion.Status == SuggestionStatus.Pending)
            .ToListAsync(cancellationToken);
        _db.Suggestions.RemoveRange(existing);

        // Analysis engine moved to shared TypeScript package (phase 3).
        // For now, return empty suggestions; the worker/population will fill them.
        var suggestions = new List<Suggestion>();
        _db.Suggestions.AddRange(suggestions);
        await _db.SaveChangesAsync(cancellationToken);

        return new ChapterAnalysisDto(suggestions.Select(MapSuggestion).ToList(), chapter.CurrentRevisionId);
    }

    public async Task<ChapterSuggestionDecisionDto> DecideSuggestionAsync(Guid bookId, Guid chapterId, Guid suggestionId, bool accept, ChapterSuggestionDecisionRequest request, CancellationToken cancellationToken = default)
    {
        var chapter = await LoadChapterAsync(bookId, chapterId, cancellationToken);
        var suggestion = await _db.Suggestions.SingleOrDefaultAsync(item => item.Id == suggestionId && item.ChapterId == chapter.Id, cancellationToken)
            ?? throw new NotFoundException("پیشنهاد موردنظر پیدا نشد.");

        if (suggestion.Status != SuggestionStatus.Pending)
            throw new ConflictException("این پیشنهاد قبلاً بررسی شده است.");
        if (suggestion.RevisionId != chapter.CurrentRevisionId)
            throw new ConflictException("این پیشنهاد برای نسخهٔ فعلی فصل نیست؛ دوباره فصل را تحلیل کنید.");

        if (accept)
        {
            if (request.Html is null || request.ExpectedRevisionId != chapter.CurrentRevisionId)
                throw new ConflictException("برای پذیرش پیشنهاد، متن و شناسهٔ نسخهٔ فعلی فصل را ارسال کنید.");
            if (request.Html.Length > 2_000_000)
                throw new ValidationException("حجم متن فصل از حد مجاز بیشتر است.");

            var plainText = HtmlText.ToPlainText(request.Html);
            var revision = new ChapterRevision
            {
                ChapterId = chapter.Id,
                Html = request.Html,
                PlainText = plainText,
                CreatedByUserId = RequireUserId(),
                Reason = ChapterRevisionReason.Accept,
                ParentRevisionId = chapter.CurrentRevisionId
            };
            _db.ChapterRevisions.Add(revision);
            chapter.CurrentHtml = request.Html;
            chapter.CurrentRevisionId = revision.Id;
            chapter.WordCount = plainText.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
            suggestion.Status = SuggestionStatus.Accepted;
        }
        else
        {
            suggestion.Status = SuggestionStatus.Dismissed;
        }

        suggestion.DecidedByUserId = RequireUserId();
        suggestion.DecidedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);
        return new ChapterSuggestionDecisionDto(suggestion.Id, suggestion.Status, chapter.CurrentRevisionId);
    }

    private async Task<Book> RequireOwnedBookAsync(Guid bookId, CancellationToken cancellationToken)
    {
        var book = await _db.Books.SingleOrDefaultAsync(item => item.Id == bookId, cancellationToken);
        if (book is null || book.OwnerUserId != RequireUserId())
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        return book;
    }

    private async Task<Chapter> LoadChapterAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken)
    {
        await RequireOwnedBookAsync(bookId, cancellationToken);
        return await _db.Chapters.SingleOrDefaultAsync(chapter => chapter.Id == chapterId && chapter.BookId == bookId, cancellationToken)
            ?? throw new NotFoundException("فصل موردنظر یافت نشد.");
    }

    private Guid RequireUserId() => _currentUser.UserId ?? throw new UnauthorizedAccessException("شناسایی کاربر انجام نشد.");

    private static ChapterSummaryDto MapSummary(Chapter chapter) => new(
        chapter.Id, chapter.BookId, chapter.Index, chapter.Title, chapter.WordCount,
        chapter.IsReviewed, chapter.ProcessingStatus, chapter.CurrentRevisionId);

    private static ChapterRevisionDto MapRevision(ChapterRevision revision) => new(
        revision.Id, revision.ChapterId, revision.Html, GetRevisionPlainText(revision),
        revision.CreatedByUserId, revision.CreatedAt, revision.Reason, revision.ParentRevisionId);

    private static string GetRevisionPlainText(ChapterRevision revision) =>
        revision.Reason == ChapterRevisionReason.Import && revision.PlainText.Length == 0
            ? HtmlText.ToPlainText(revision.Html)
            : revision.PlainText;

    private static ChapterSuggestionDto MapSuggestion(Suggestion suggestion) => new(
        suggestion.Id, suggestion.RevisionId, suggestion.Category, suggestion.Severity,
        suggestion.Start, suggestion.End, suggestion.OriginalText, suggestion.SuggestedText,
        suggestion.Explanation, suggestion.Status, suggestion.Source, suggestion.RuleId);

    private static ChapterDetailDto MapDetail(Chapter chapter, IReadOnlyList<ChapterRevision> revisions) => new(
        MapSummary(chapter), chapter.OriginalHtml, chapter.CurrentHtml, revisions.Select(MapRevision).ToList());
}
