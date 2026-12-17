namespace QalamAkhar.Application.Features.Admin.DTOs;

/// <summary>شاخص‌های داشبورد مدیریت.</summary>
public sealed record AdminDashboardDto(
    int ActiveUsers,
    int TotalBooks,
    int FailedProcessing,
    int TotalRevisions,
    IReadOnlyDictionary<string, int> BooksByStatus);