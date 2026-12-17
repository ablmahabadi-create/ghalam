using Microsoft.AspNetCore.Mvc;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Application.Features.Books.DTOs;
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

    public AdminBooksController(IAdminService admin)
    {
        _admin = admin;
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

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<IApiResponse<AdminBookDetailDto>>> Get(Guid id, CancellationToken cancellationToken = default)
    {
        var result = await _admin.GetAdminBookAsync(id, cancellationToken);
        return Ok(ApiResponse<AdminBookDetailDto>.Ok(result));
    }
}