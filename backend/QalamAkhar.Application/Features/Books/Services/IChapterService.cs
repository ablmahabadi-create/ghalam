using QalamAkhar.Application.Features.Books.DTOs;

namespace QalamAkhar.Application.Features.Books.Services;

public interface IChapterService
{
    Task<IReadOnlyList<ChapterSummaryDto>> ListAsync(Guid bookId, CancellationToken cancellationToken = default);
    Task<ChapterDetailDto> GetAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken = default);
    Task<ChapterDetailDto> SaveAsync(Guid bookId, Guid chapterId, SaveChapterRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ChapterRevisionDto>> ListRevisionsAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken = default);
    Task<ChapterDetailDto> RestoreRevisionAsync(Guid bookId, Guid chapterId, Guid revisionId, Guid? expectedRevisionId, CancellationToken cancellationToken = default);
    Task<ChapterAnalysisDto> AnalyzeAsync(Guid bookId, Guid chapterId, CancellationToken cancellationToken = default);
    Task<ChapterSuggestionDecisionDto> DecideSuggestionAsync(Guid bookId, Guid chapterId, Guid suggestionId, bool accept, ChapterSuggestionDecisionRequest request, CancellationToken cancellationToken = default);
}
