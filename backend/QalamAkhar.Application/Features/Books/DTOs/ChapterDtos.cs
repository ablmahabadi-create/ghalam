using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.DTOs;

public sealed record ChapterSummaryDto(Guid Id, Guid BookId, int Index, string Title, int WordCount, bool IsReviewed, ChapterProcessingStatus ProcessingStatus, Guid? CurrentRevisionId);

public sealed record ChapterRevisionDto(Guid Id, Guid ChapterId, string Html, string PlainText, Guid? CreatedByUserId, DateTime CreatedAt, ChapterRevisionReason Reason, Guid? ParentRevisionId);

public sealed record ChapterDetailDto(ChapterSummaryDto Chapter, string OriginalHtml, string CurrentHtml, IReadOnlyList<ChapterRevisionDto> Revisions);

public sealed record SaveChapterRequest(string Html, Guid? ExpectedRevisionId, string? Title = null);
public sealed record RestoreChapterRequest([property: System.Text.Json.Serialization.JsonRequired] Guid? ExpectedRevisionId);

public sealed record ChapterSuggestionDecisionRequest(string? Html = null, Guid? ExpectedRevisionId = null);

public sealed record ChapterSuggestionDecisionDto(Guid SuggestionId, SuggestionStatus Status, Guid? CurrentRevisionId);

public sealed record ChapterSuggestionDto(Guid Id, Guid? RevisionId, SuggestionCategory Category, SuggestionSeverity Severity, int Start, int End, string OriginalText, string SuggestedText, string Explanation, SuggestionStatus Status, SuggestionSource Source, string RuleId);

public sealed record ChapterAnalysisDto(IReadOnlyList<ChapterSuggestionDto> Suggestions, Guid? CurrentRevisionId = null);
