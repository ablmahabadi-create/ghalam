namespace QalamAkhar.Application.Features.Admin.DTOs;

public sealed record AdminTrendPointDto(string Date, int BooksCreated, int RevisionsCreated);

public sealed record AdminTrendDto(IReadOnlyList<AdminTrendPointDto> Points);