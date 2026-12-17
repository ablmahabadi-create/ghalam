namespace QalamAkhar.Application.Features.Admin.DTOs;

/// <summary>پیش‌فرض چاپ سامانه.</summary>
public sealed record PrintDefaultDto(
    Guid Id,
    string SettingsJson,
    Guid Revision,
    int Version,
    DateTime CreatedAtUtc);

/// <summary>درخواست ذخیرهٔ پیش‌فرض چاپ.</summary>
public sealed record SavePrintDefaultRequest(string SettingsJson, Guid? ExpectedRevision);

/// <summary>درخواست بازگشت به نسخهٔ قبلی.</summary>
public sealed record RollbackPrintDefaultRequest(Guid SourceId, Guid? ExpectedRevision);