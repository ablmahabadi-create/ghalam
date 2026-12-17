using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Api.Controllers;

[ApiController]
[Route("api/admin/books")]
[HasPermission(Permissions.BooksMetadataView)]
public sealed class AdminBooksController : ControllerBase
{
    private readonly IAdminService _admin;
    private readonly BookProcessingChannel _channel;

    public AdminBooksController(IAdminService admin, BookProcessingChannel channel)
    {
        _admin = admin;
        _channel = channel;
    }

    [HttpGet]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<AdminBookListItemDto>>>> List(
        [FromQuery] string? search,
        [FromQuery] BookStatus? status,
        [FromQuery] Guid? ownerId,
        [FromQuery] bool trash = false,
        CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetAdminBooksAsync(search, status, ownerId, trash, cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<AdminBookListItemDto>>.Ok(result));
    }

    [HttpGet("export.csv")]
    [HasPermission(Permissions.BooksMetadataView)]
    public async Task<IActionResult> ExportCsv(CancellationToken cancellationToken = default)
    {
        var books = await _admin.GetAdminBooksAsync(cancellationToken: cancellationToken);
        var sb = new System.Text.StringBuilder();
        sb.Append('\uFEFF');
        sb.AppendLine("Id,Title,Author,Owner,Status,TotalChunks,ProcessedChunks,CreatedAt");
        foreach (var b in books)
        {
            sb.AppendLine(string.Join(',',
                Csv(b.Id.ToString()),
                Csv(b.Title),
                Csv(b.Author),
                Csv(b.OwnerUsername ?? b.OwnerUserId.ToString()),
                Csv(b.Status.ToString()),
                b.TotalChunks,
                b.ProcessedChunks,
                Csv(b.CreatedAtUtc.ToString("O"))));
        }
        var bytes = System.Text.Encoding.UTF8.GetBytes(sb.ToString());
        return File(bytes, "text/csv; charset=utf-8", "books.csv");
    }

    private static string Csv(string? value)
    {
        if (value is null) return "";
        var v = value;
        if (v.StartsWith("=") || v.StartsWith("+") || v.StartsWith("-") || v.StartsWith("@"))
        {
            v = "'" + v;
        }
        if (v.Contains(',') || v.Contains('"') || v.Contains('\n'))
        {
            v = "\"" + v.Replace("\"", "\"\"") + "\"";
        }
        return v;
    }

    [HttpGet("health")]
    [HasPermission(Permissions.BooksHealthView)]
    public async Task<ActionResult<IApiResponse<IReadOnlyList<AdminBookHealthIssueDto>>>> Health(CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetBooksHealthAsync(cancellationToken);
        return Ok(ApiResponse<IReadOnlyList<AdminBookHealthIssueDto>>.Ok(result));
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<IApiResponse<AdminBookDetailDto>>> Get(Guid id, CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetAdminBookAsync(id, cancellationToken);
        return Ok(ApiResponse<AdminBookDetailDto>.Ok(result));
    }

    [HttpPost("{id:guid}/retry-processing")]
    [HasPermission(Permissions.BooksProcessingManage)]
    public async Task<ActionResult<IApiResponse<object?>>> RetryProcessing(Guid id, CancellationToken cancellationToken = default)
    {
        await _admin.RetryBookProcessingAsync(id, cancellationToken);
        _channel.Writer.TryWrite(id);
        return Ok(ApiResponse<object?>.Ok(null, "تلاش مجدد پردازش ثبت شد."));
    }

    [HttpDelete("{id:guid}")]
    [HasPermission(Permissions.BooksTrashManage)]
    public async Task<ActionResult<IApiResponse<object?>>> Trash(Guid id, CancellationToken cancellationToken = default)
    {
        await _admin.TrashBookAsync(id, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "کتاب به سطل زباله منتقل شد."));
    }

    [HttpPost("{id:guid}/restore")]
    [HasPermission(Permissions.BooksTrashManage)]
    public async Task<ActionResult<IApiResponse<object?>>> Restore(Guid id, CancellationToken cancellationToken = default)
    {
        await _admin.RestoreBookAsync(id, cancellationToken);
        return Ok(ApiResponse<object?>.Ok(null, "کتاب بازگردانی شد."));
    }
}