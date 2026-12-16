using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

[ApiController]
[Route("api/books/{bookId:guid}/chapters")]
[HasPermission(Permissions.SiteAccess)]
public sealed class ChaptersController(IChapterService chapters) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<ChapterSummaryDto>>>> List(Guid bookId, CancellationToken cancellationToken) =>
        Ok(ApiResponse<IReadOnlyList<ChapterSummaryDto>>.Ok(await chapters.ListAsync(bookId, cancellationToken)));

    [HttpGet("{chapterId:guid}")]
    public async Task<ActionResult<IApiResponse<ChapterDetailDto>>> Get(Guid bookId, Guid chapterId, CancellationToken cancellationToken) =>
        Ok(ApiResponse<ChapterDetailDto>.Ok(await chapters.GetAsync(bookId, chapterId, cancellationToken)));

    [HttpPut("{chapterId:guid}")]
    public async Task<ActionResult<IApiResponse<ChapterDetailDto>>> Save(Guid bookId, Guid chapterId, SaveChapterRequest request, CancellationToken cancellationToken) =>
        Ok(ApiResponse<ChapterDetailDto>.Ok(await chapters.SaveAsync(bookId, chapterId, request, cancellationToken), "فصل ذخیره شد."));

    [HttpGet("{chapterId:guid}/revisions")]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<ChapterRevisionDto>>>> Revisions(Guid bookId, Guid chapterId, CancellationToken cancellationToken) =>
        Ok(ApiResponse<IReadOnlyList<ChapterRevisionDto>>.Ok(await chapters.ListRevisionsAsync(bookId, chapterId, cancellationToken)));

    [HttpPost("{chapterId:guid}/revisions/{revisionId:guid}/restore")]
    public async Task<ActionResult<IApiResponse<ChapterDetailDto>>> Restore(Guid bookId, Guid chapterId, Guid revisionId, RestoreChapterRequest request, CancellationToken cancellationToken) =>
        Ok(ApiResponse<ChapterDetailDto>.Ok(await chapters.RestoreRevisionAsync(bookId, chapterId, revisionId, request.ExpectedRevisionId, cancellationToken), "نسخهٔ فصل بازگردانی شد."));

    [HttpPost("{chapterId:guid}/analyze")]
    public async Task<ActionResult<IApiResponse<ChapterAnalysisDto>>> Analyze(Guid bookId, Guid chapterId, CancellationToken cancellationToken) =>
        Ok(ApiResponse<ChapterAnalysisDto>.Ok(await chapters.AnalyzeAsync(bookId, chapterId, cancellationToken)));

    [HttpPost("{chapterId:guid}/suggestions/{suggestionId:guid}/accept")]
    public async Task<ActionResult<IApiResponse<ChapterSuggestionDecisionDto>>> AcceptSuggestion(Guid bookId, Guid chapterId, Guid suggestionId, ChapterSuggestionDecisionRequest request, CancellationToken cancellationToken) =>
        Ok(ApiResponse<ChapterSuggestionDecisionDto>.Ok(await chapters.DecideSuggestionAsync(bookId, chapterId, suggestionId, true, request, cancellationToken)));

    [HttpPost("{chapterId:guid}/suggestions/{suggestionId:guid}/dismiss")]
    public async Task<ActionResult<IApiResponse<ChapterSuggestionDecisionDto>>> DismissSuggestion(Guid bookId, Guid chapterId, Guid suggestionId, CancellationToken cancellationToken) =>
        Ok(ApiResponse<ChapterSuggestionDecisionDto>.Ok(await chapters.DecideSuggestionAsync(bookId, chapterId, suggestionId, false, new ChapterSuggestionDecisionRequest(), cancellationToken)));
}
