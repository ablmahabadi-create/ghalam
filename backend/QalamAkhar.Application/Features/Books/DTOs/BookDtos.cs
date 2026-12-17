using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Books.DTOs;

/// <summary>تنظیمات محدود پیشنهادهای محلی و واژه‌های محافظت‌شدهٔ کتاب.</summary>
public sealed record BookStyleGuideDto(bool VirastarEnabled, bool CompoundsEnabled, IReadOnlyList<string> ProtectedTerms, Guid Revision);

/// <summary>ویرایش تنظیمات با شناسهٔ بازبینی دریافتی.</summary>
public sealed record UpdateBookStyleGuideRequest(bool VirastarEnabled, bool CompoundsEnabled, IReadOnlyList<string>? ProtectedTerms, Guid? ExpectedRevision);

/// <summary>آیتم فهرست مدیریتی کتاب (فقط فراداده).</summary>
public sealed record AdminBookListItemDto(
    Guid Id,
    string Title,
    string? Author,
    Guid? PublisherId,
    Guid OwnerUserId,
    string? OwnerUsername,
    BookStatus Status,
    int TotalChunks,
    int ProcessedChunks,
    string? ErrorMessage,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc,
    bool IsDeleted);

/// <summary>خلاصهٔ کتاب پس از بارگذاری.</summary>
public sealed record BookSummaryDto(
    Guid Id,
    string Title,
    BookStatus Status,
    int TotalChunks,
    int ProcessedChunks,
    string? ErrorMessage,
    DateTime CreatedAtUtc);

/// <summary>خلاصهٔ فصل برای صفحهٔ جزئیات مدیریتی (بدون متن).</summary>
public sealed record AdminBookChapterSummaryDto(
    Guid Id,
    int Index,
    string Title,
    int WordCount,
    ChapterProcessingStatus ProcessingStatus,
    int RevisionCount,
    int SuggestionCount,
    bool IsReviewed);

/// <summary>جزئیات کتاب برای مدیریت (فقط فراداده و شمارنده‌ها).</summary>
public sealed record AdminBookDetailDto(
    Guid Id,
    string Title,
    string? Author,
    Guid? PublisherId,
    Guid OwnerUserId,
    string? OwnerUsername,
    BookStatus Status,
    int TotalChunks,
    int ProcessedChunks,
    string? ErrorMessage,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc,
    bool IsDeleted,
    string? OriginalFileName,
    bool HasOriginalFile,
    IReadOnlyList<AdminBookChapterSummaryDto> Chapters);

/// <summary>مسئلهٔ سلامت کتاب برای گزارش فقط‌خواندنی.</summary>
public sealed record AdminBookHealthIssueDto(
    Guid BookId,
    string Title,
    string IssueType,
    string Message);

/// <summary>وضعیت پردازش کتاب با درصد پیشرفت.</summary>
public sealed record BookStatusDto(
    Guid Id,
    string Title,
    BookStatus Status,
    int TotalChunks,
    int ProcessedChunks,
    int ProgressPercent,
    int LastEditedChunkIndex,
    string? ErrorMessage,
    int EditorCursorOffset = 0,
    double EditorScrollRatio = 0,
    DateTime? LastOpenedAtUtc = null,
    Guid? LastOpenedChapterId = null);

/// <summary>نقطهٔ ادامهٔ کار: آخرین کتابی که کاربر در آن بوده است.</summary>
public sealed record EditorResumePointDto(
    Guid BookId,
    string Title,
    BookStatus Status,
    int ChunkIndex,
    string? ChunkTitle,
    int TotalChunks,
    int CursorOffset,
    double ScrollRatio,
    DateTime LastOpenedAtUtc,
    Guid? ChapterId = null);

/// <summary>یک پیشنهاد ویرایشی فصل.</summary>
public sealed record ChunkSuggestionDto(
    Guid Id,
    SuggestionCategory Category,
    SuggestionStatus Status,
    int StartOffset,
    int EndOffset,
    string OriginalText,
    string SuggestedText,
    string Explanation);

/// <summary>بخش کتاب همراه پیشنهادهایش.</summary>
public sealed record BookChunkDto(
    Guid Id,
    int ChunkIndex,
    string ChapterTitle,
    int WordCount,
    BookChunkStatus Status,
    string OriginalText,
    string? EditedText,
    IReadOnlyList<ChunkSuggestionDto> Suggestions,
    bool IsReviewed = false,
    Guid? ChapterId = null);

/// <summary>درخواست ثبت آخرین بخش در حال ویرایش.</summary>
public sealed record UpdateProgressRequest(int LastEditedChunkIndex, bool? IsReviewed = null);

/// <summary>ثبت جای دقیق کار در ویرایشگر برای ادامهٔ نشست بعد.</summary>
public sealed record UpdateEditorPositionRequest(int? ChunkIndex, int CursorOffset, double ScrollRatio, Guid? ChapterId = null);

/// <summary>نتیجهٔ تصمیم دربارهٔ یک پیشنهاد.</summary>
public sealed record SuggestionDecisionDto(
    Guid SuggestionId,
    SuggestionStatus Status,
    string EditedText);
