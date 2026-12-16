using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>A book chapter with its original text and current editable revision.</summary>
public sealed class Chapter : AuditableEntity
{
    public Guid BookId { get; set; }
    public Book? Book { get; set; }
    public int Index { get; set; }
    public string Title { get; set; } = string.Empty;
    public string OriginalHtml { get; set; } = string.Empty;
    public string CurrentHtml { get; set; } = string.Empty;
    public Guid? CurrentRevisionId { get; set; }
    public int WordCount { get; set; }
    public bool IsReviewed { get; set; }
    public ChapterProcessingStatus ProcessingStatus { get; set; } = ChapterProcessingStatus.Pending;

    /// <summary>نگاشت ایندکس پاراگراف‌های فایل اصلی برای خروجی Word (JSON آرایهٔ اعداد).</summary>
    public string ElementMappingJson { get; set; } = string.Empty;

    public ICollection<ChapterRevision> Revisions { get; set; } = new List<ChapterRevision>();
    public ICollection<Suggestion> Suggestions { get; set; } = new List<Suggestion>();
}
