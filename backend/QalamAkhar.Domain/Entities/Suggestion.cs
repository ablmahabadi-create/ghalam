using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>An editorial proposal attached to a specific chapter revision.</summary>
public sealed class Suggestion : AuditableEntity
{
    public Guid ChapterId { get; set; }
    public Chapter? Chapter { get; set; }
    public Guid? RevisionId { get; set; }
    public SuggestionCategory Category { get; set; }
    public SuggestionSeverity Severity { get; set; } = SuggestionSeverity.Medium;
    public int Start { get; set; }
    public int End { get; set; }
    public string OriginalText { get; set; } = string.Empty;
    public string SuggestedText { get; set; } = string.Empty;
    public string Explanation { get; set; } = string.Empty;
    public SuggestionStatus Status { get; set; } = SuggestionStatus.Pending;
    public Guid? DecidedByUserId { get; set; }
    public DateTime? DecidedAt { get; set; }
    public SuggestionSource Source { get; set; } = SuggestionSource.Rule;
    public string RuleId { get; set; } = string.Empty;
}
