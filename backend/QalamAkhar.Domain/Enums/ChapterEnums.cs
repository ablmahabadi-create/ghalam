namespace QalamAkhar.Domain.Enums;

public enum ChapterProcessingStatus
{
    Pending = 0,
    Processing = 1,
    Ready = 2,
    Failed = 3
}

public enum ChapterRevisionReason
{
    Save = 0,
    Restore = 1,
    Accept = 2,
    Import = 3
}

public enum SuggestionSource
{
    Rule = 0,
    Llm = 1
}
