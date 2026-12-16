using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>An immutable snapshot of a chapter's text.</summary>
public sealed class ChapterRevision : AuditableEntity
{
    public Guid ChapterId { get; set; }
    public Chapter? Chapter { get; set; }
    public string Html { get; set; } = string.Empty;
    public string PlainText { get; set; } = string.Empty;
    public Guid? CreatedByUserId { get; set; }
    public ChapterRevisionReason Reason { get; set; } = ChapterRevisionReason.Save;
    public Guid? ParentRevisionId { get; set; }
}
