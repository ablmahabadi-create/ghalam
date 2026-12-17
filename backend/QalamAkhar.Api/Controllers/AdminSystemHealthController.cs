using System.IO;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Api.Authorization;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Common.Models;
using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Api.Controllers;

public sealed record SystemHealthDto(
    string Database,
    string FileStorage,
    string ProcessingQueue,
    string Version);

[ApiController]
[Route("api/admin/system-health")]
[HasPermission(Permissions.SystemHealthView)]
public sealed class AdminSystemHealthController : ControllerBase
{
    private readonly IApplicationDbContext _db;
    private readonly IBookFileStorage _storage;

    public AdminSystemHealthController(IApplicationDbContext db, IBookFileStorage storage)
    {
        _db = db;
        _storage = storage;
    }

    [HttpGet]
    public async Task<ActionResult<IApiResponse<SystemHealthDto>>> Get(CancellationToken cancellationToken = default)
    {
        var dbStatus = "unknown";
        try
        {
            await _db.Permissions.AnyAsync(cancellationToken);
            dbStatus = "ok";
        }
        catch
        {
            dbStatus = "error";
        }

        var storageStatus = "unknown";
        try
        {
            var tempPath = _storage.Save(Guid.NewGuid(), "health.txt", new MemoryStream(System.Text.Encoding.UTF8.GetBytes("ok")), cancellationToken);
            using var stream = _storage.Open(tempPath);
            using var reader = new StreamReader(stream);
            var content = await reader.ReadToEndAsync(cancellationToken);
            _storage.Delete(tempPath);
            storageStatus = content == "ok" ? "ok" : "error";
        }
        catch
        {
            storageStatus = "error";
        }

        var version = typeof(AdminSystemHealthController).Assembly.GetName().Version?.ToString() ?? "unknown";

        var dto = new SystemHealthDto(dbStatus, storageStatus, "unknown", version);
        return Ok(ApiResponse<SystemHealthDto>.Ok(dto));
    }
}