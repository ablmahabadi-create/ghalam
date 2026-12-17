using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Admin.DTOs;
using QalamAkhar.Application.Features.Books.DTOs;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Auth.DTOs;
using QalamAkhar.Application.Features.Menus.Services;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Admin.Services;

/// <summary>
/// پیاده‌سازی سرویس مدیریت مجوزها، نقش‌ها و کاربران.
/// </summary>
public sealed class AdminService : IAdminService
{
    /// <summary>نام نقش سیستمی پیش‌فرض کاربران سایت (بدون مجوز مدیریتی).</summary>
    private const string MemberRoleName = "Member";

    private readonly IApplicationDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IDateTime _dateTime;
    private readonly IValidator<CreateRoleRequest> _createRoleValidator;
    private readonly IValidator<UpdateRoleRequest> _updateRoleValidator;
    private readonly IValidator<ReplaceRolePermissionsRequest> _replaceRolePermissionsValidator;
    private readonly IValidator<CreateUserRequest> _createUserValidator;
    private readonly IValidator<UpdateUserRequest> _updateUserValidator;
    private readonly IValidator<ReplaceUserRolesRequest> _replaceUserRolesValidator;
    private readonly ICurrentUserService? _currentUser;
    private readonly IAuditLogService? _auditLog;
    private readonly IBookFileStorage? _bookFileStorage;


    public AdminService(
        IApplicationDbContext db,
        IPasswordHasher passwordHasher,
        IDateTime dateTime,
        IValidator<CreateRoleRequest> createRoleValidator,
        IValidator<UpdateRoleRequest> updateRoleValidator,
        IValidator<ReplaceRolePermissionsRequest> replaceRolePermissionsValidator,
        IValidator<CreateUserRequest> createUserValidator,
        IValidator<UpdateUserRequest> updateUserValidator,
        IValidator<ReplaceUserRolesRequest> replaceUserRolesValidator,
        ICurrentUserService? currentUser = null,
        IAuditLogService? auditLog = null,
        IBookFileStorage? bookFileStorage = null)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _dateTime = dateTime;
        _createRoleValidator = createRoleValidator;
        _updateRoleValidator = updateRoleValidator;
        _replaceRolePermissionsValidator = replaceRolePermissionsValidator;
        _createUserValidator = createUserValidator;
        _updateUserValidator = updateUserValidator;
        _replaceUserRolesValidator = replaceUserRolesValidator;
        _currentUser = currentUser;
        _auditLog = auditLog;
        _bookFileStorage = bookFileStorage;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<PermissionDto>> GetPermissionsAsync(CancellationToken cancellationToken = default)
    {
        var permissions = await _db.Permissions
            .AsNoTracking()
            .OrderBy(p => p.Group)
            .ThenBy(p => p.Key)
            .Select(p => new PermissionDto(p.Id, p.Key, p.Group, p.Description))
            .ToListAsync(cancellationToken);

        return permissions;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<RoleDto>> GetRolesAsync(CancellationToken cancellationToken = default)
    {
        var roles = await _db.Roles
            .AsNoTracking()
            .Include(r => r.RolePermissions)
                .ThenInclude(rp => rp.Permission)
            .Include(r => r.RoleMenuItems)
            .OrderBy(r => r.Name)
            .ToListAsync(cancellationToken);

        return roles.Select(RoleDtoMapper.ToDto).ToList();
    }

    /// <inheritdoc />
    public Task<RoleDto> CreateRoleAsync(CreateRoleRequest request, CancellationToken cancellationToken = default) =>
        AuditGuardedAsync(
            AuditOperations.RoleCreate,
            "Role",
            async () =>
            {
                await _createRoleValidator.ValidateAndThrowAsync(request, cancellationToken);

                var name = request.Name.Trim();
                if (await _db.Roles.AnyAsync(r => r.Name.ToLower() == name.ToLower(), cancellationToken))
                {
                    throw new ConflictException("نقشی با این نام از قبل وجود دارد.");
                }

                var role = new Role
                {
                    Name = name,
                    Description = request.Description?.Trim(),
                    IsSystemRole = false
                };

                _db.Roles.Add(role);
                await _db.SaveChangesAsync(cancellationToken);

                return RoleDtoMapper.ToDto(role);
            },
            role => role.Id.ToString(),
            role => new Dictionary<string, string?> { ["name"] = role.Name },
            cancellationToken);

    /// <inheritdoc />
    public Task<RoleDto> UpdateRoleAsync(Guid roleId, UpdateRoleRequest request, CancellationToken cancellationToken = default) =>
        AuditGuardedAsync(
            AuditOperations.RoleUpdate,
            "Role",
            async () =>
            {
                await _updateRoleValidator.ValidateAndThrowAsync(request, cancellationToken);

                var role = await _db.Roles
                    .Include(r => r.RolePermissions)
                        .ThenInclude(rp => rp.Permission)
                    .Include(r => r.RoleMenuItems)
                    .SingleOrDefaultAsync(r => r.Id == roleId, cancellationToken);

                if (role is null)
                {
                    throw new NotFoundException("نقش موردنظر یافت نشد.");
                }

                if (request.Name is not null)
                {
                    var newName = request.Name.Trim();
                    if (role.IsSystemRole && !string.Equals(newName, role.Name, StringComparison.Ordinal))
                    {
                        throw new ValidationException("نام نقش سیستمی قابل تغییر نیست.");
                    }

                    if (!string.Equals(newName, role.Name, StringComparison.OrdinalIgnoreCase))
                    {
                        if (await _db.Roles.AnyAsync(r => r.Name.ToLower() == newName.ToLower() && r.Id != roleId, cancellationToken))
                        {
                            throw new ConflictException("نقشی با این نام از قبل وجود دارد.");
                        }

                        role.Name = newName;
                    }
                }

                if (request.Description is not null)
                {
                    role.Description = request.Description.Trim();
                }

                await _db.SaveChangesAsync(cancellationToken);

                return RoleDtoMapper.ToDto(role);
            },
            role => role.Id.ToString(),
            role => new Dictionary<string, string?> { ["name"] = role.Name },
            cancellationToken);

    /// <inheritdoc />
    public async Task DeleteRoleAsync(Guid roleId, CancellationToken cancellationToken = default)
    {
        await AuditGuardedAsync(
            AuditOperations.RoleDelete,
            "Role",
            async () =>
            {
                var role = await _db.Roles
                    .Include(r => r.UserRoles)
                    .Include(r => r.RolePermissions)
                    .SingleOrDefaultAsync(r => r.Id == roleId, cancellationToken);

                if (role is null)
                {
                    throw new NotFoundException("نقش موردنظر یافت نشد.");
                }

                if (role.IsSystemRole)
                {
                    throw new ValidationException("نقش سیستمی قابل حذف نیست.");
                }

                if (role.UserRoles.Count > 0)
                {
                    throw new ValidationException("نقشی که به کاربران اختصاص دارد قابل حذف نیست؛ ابتدا نقش کاربران را تغییر دهید.");
                }

                await EnsureEffectiveAdminRemainsAsync(
                    deactivatedUserId: null,
                    userOverride: null,
                    roleOverride: null,
                    deletedRoleId: role.Id,
                    cancellationToken);

                _db.Roles.Remove(role);
                await _db.SaveChangesAsync(cancellationToken);
                return true;
            },
            _ => roleId.ToString(),
            null,
            cancellationToken);
    }

    /// <inheritdoc />
    public Task<RoleDto> ReplaceRolePermissionsAsync(Guid roleId, ReplaceRolePermissionsRequest request, CancellationToken cancellationToken = default) =>
        AuditGuardedAsync(
            AuditOperations.RolePermissionsReplace,
            "Role",
            async () =>
        {
            await _replaceRolePermissionsValidator.ValidateAndThrowAsync(request, cancellationToken);

            var role = await _db.Roles
                .Include(r => r.RolePermissions)
                    .ThenInclude(rp => rp.Permission)
                .Include(r => r.RoleMenuItems)
                .SingleOrDefaultAsync(r => r.Id == roleId, cancellationToken);

            if (role is null)
            {
                throw new NotFoundException("نقش موردنظر یافت نشد.");
            }

            if (role.IsSystemRole)
            {
                throw new ValidationException("مجوزهای نقش سیستمی قابل تغییر نیست.");
            }

            var requestedIds = request.PermissionIds.Distinct().ToList();
            var validPermissions = await _db.Permissions
                .Where(p => requestedIds.Contains(p.Id))
                .Select(p => new { p.Id, p.Key })
                .ToListAsync(cancellationToken);

            var validIds = validPermissions.Select(p => p.Id).ToList();
            var missingIds = requestedIds.Except(validIds).ToList();
            if (missingIds.Count > 0)
            {
                throw new ValidationException("برخی مجوزهای ارسالی در سامانه وجود ندارند.");
            }

            var requestedKeys = validPermissions.Select(p => p.Key).ToList();
            await EnsureActorCanGrantAsync(requestedKeys, cancellationToken);
            await EnsureEffectiveAdminRemainsAsync(
                deactivatedUserId: null,
                userOverride: null,
                roleOverride: (role.Id, requestedKeys),
                deletedRoleId: null,
                cancellationToken);

            role.RolePermissions.Clear();
            var now = _dateTime.UtcNow;
            foreach (var permissionId in validIds)
            {
                role.RolePermissions.Add(new RolePermission
                {
                    RoleId = role.Id,
                    PermissionId = permissionId,
                    GrantedAt = now
                });
            }

            await _db.SaveChangesAsync(cancellationToken);

            // پس از ذخیره، نقش را با گراف کامل مجوزها دوباره بارگذاری می‌کنیم؛
            // موجودیت‌های RolePermission تازه‌افزوده، ناوبری «Permission» تهی دارند
            // (شناسه‌ها با پروجکشن خوانده شده‌اند و در ChangeTracker قرار ندارند)،
            // بنابراین نگاشت مستقیم باعث NullReferenceException می‌شد.
            var reloaded = await _db.Roles
                .AsNoTracking()
                .Include(r => r.RolePermissions)
                    .ThenInclude(rp => rp.Permission)
                .Include(r => r.RoleMenuItems)
                .SingleOrDefaultAsync(r => r.Id == roleId, cancellationToken);

            return reloaded is null
                ? throw new NotFoundException("نقش موردنظر یافت نشد.")
                : RoleDtoMapper.ToDto(reloaded);
            },
            role => role.Id.ToString(),
            role => new Dictionary<string, string?> { ["permissionCount"] = role.Permissions.Count.ToString() },
            cancellationToken);

    /// <inheritdoc />
    public async Task<IReadOnlyList<UserDto>> GetUsersAsync(CancellationToken cancellationToken = default)
    {
        var users = await _db.Users
            .AsNoTracking()
            .IncludeIdentityGraph()
            .OrderBy(u => u.Username)
            .ToListAsync(cancellationToken);

        return users.Select(MapUser).ToList();
    }

    /// <inheritdoc />
    public async Task<UserDto> GetUserAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users
            .AsNoTracking()
            .IncludeIdentityGraph()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null)
        {
            throw new NotFoundException("کاربر موردنظر یافت نشد.");
        }

        return MapUser(user);
    }

    /// <inheritdoc />
    public Task<UserDto> UpdateUserAsync(Guid userId, UpdateUserRequest request, CancellationToken cancellationToken = default) =>
        AuditGuardedAsync(
            AuditOperations.UserUpdate,
            "User",
            async () =>
            {
                await _updateUserValidator.ValidateAndThrowAsync(request, cancellationToken);

                var user = await _db.Users
                    .IncludeIdentityGraph()
                    .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

                if (user is null)
                {
                    throw new NotFoundException("کاربر موردنظر یافت نشد.");
                }

                if (request.Username is not null)
                {
                    var newUsername = request.Username.Trim();
                    if (!string.Equals(newUsername, user.Username, StringComparison.Ordinal))
                    {
                        if (await _db.Users.AnyAsync(u => u.Username.ToLower() == newUsername.ToLower() && u.Id != userId, cancellationToken))
                        {
                            throw new ConflictException("کاربری با این نام کاربری از قبل وجود دارد.");
                        }
                        user.Username = newUsername;
                    }
                }

                if (request.Email is not null)
                {
                    var newEmail = request.Email.Trim().ToLowerInvariant();
                    if (!string.Equals(newEmail, user.Email, StringComparison.Ordinal))
                    {
                        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == newEmail && u.Id != userId, cancellationToken))
                        {
                            throw new ConflictException("کاربری با این ایمیل از قبل وجود دارد.");
                        }
                        user.Email = newEmail;
                    }
                }

                if (request.FullName is not null)
                {
                    user.FullName = request.FullName.Trim();
                }

                await _db.SaveChangesAsync(cancellationToken);

                return MapUser(user);
            },
            user => user.Id.ToString(),
            user => new Dictionary<string, string?>
            {
                ["username"] = user.Username,
                ["email"] = user.Email,
                ["fullName"] = user.FullName
            },
            cancellationToken);

    /// <inheritdoc />
    public async Task<IReadOnlyList<BookSummaryDto>> GetUserBooksAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var books = await _db.Books
            .AsNoTracking()
            .Where(b => b.OwnerUserId == userId && !b.IsDeleted)
            .OrderByDescending(b => b.CreatedAt)
            .Select(b => new BookSummaryDto(
                b.Id,
                b.Title,
                b.Status,
                b.TotalChunks,
                b.ProcessedChunks,
                b.ErrorMessage,
                b.CreatedAt))
            .ToListAsync(cancellationToken);

        return books;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<AdminBookListItemDto>> GetAdminBooksAsync(
        string? search = null,
        BookStatus? status = null,
        Guid? ownerId = null,
        bool trash = false,
        CancellationToken cancellationToken = default)
    {
        var query = _db.Books.AsNoTracking();
        query = trash ? query.Where(b => b.IsDeleted) : query.Where(b => !b.IsDeleted);
        if (status.HasValue)
        {
            query = query.Where(b => b.Status == status.Value);
        }
        if (ownerId.HasValue)
        {
            query = query.Where(b => b.OwnerUserId == ownerId.Value);
        }
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(b =>
                b.Title.ToLower().Contains(term) ||
                (b.Author != null && b.Author.ToLower().Contains(term)));
        }

        var books = await query
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync(cancellationToken);

        var ownerIds = books.Select(b => b.OwnerUserId).Distinct().ToList();
        var owners = ownerIds.Count == 0
            ? new List<(Guid Id, string Username)>()
            : (await _db.Users
                .AsNoTracking()
                .Where(u => ownerIds.Contains(u.Id))
                .Select(u => new { u.Id, u.Username })
                .ToListAsync(cancellationToken))
                .Select(u => (u.Id, u.Username))
                .ToList();
        var ownerMap = owners.ToDictionary(o => o.Id, o => o.Username);

        return books.Select(b => new AdminBookListItemDto(
            b.Id,
            b.Title,
            b.Author,
            b.PublisherId,
            b.OwnerUserId,
            ownerMap.TryGetValue(b.OwnerUserId, out var username) ? username : null,
            b.Status,
            b.TotalChunks,
            b.ProcessedChunks,
            b.ErrorMessage,
            b.CreatedAt,
            b.UpdatedAt,
            b.IsDeleted)).ToList();
    }

    /// <inheritdoc />
    public async Task<AdminBookDetailDto> GetAdminBookAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await _db.Books
            .AsNoTracking()
            .Include(b => b.Chapters)
                .ThenInclude(c => c.Revisions)
            .Include(b => b.Chapters)
                .ThenInclude(c => c.Suggestions)
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);

        if (book is null)
        {
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        }

        var ownerUsername = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == book.OwnerUserId)
            .Select(u => u.Username)
            .FirstOrDefaultAsync(cancellationToken);

        var chapters = book.Chapters
            .OrderBy(c => c.Index)
            .Select(c => new AdminBookChapterSummaryDto(
                c.Id,
                c.Index,
                c.Title,
                c.WordCount,
                c.ProcessingStatus,
                c.Revisions.Count,
                c.Suggestions.Count,
                c.IsReviewed))
            .ToList();

        return new AdminBookDetailDto(
            book.Id,
            book.Title,
            book.Author,
            book.PublisherId,
            book.OwnerUserId,
            ownerUsername,
            book.Status,
            book.TotalChunks,
            book.ProcessedChunks,
            book.ErrorMessage,
            book.CreatedAt,
            book.UpdatedAt,
            book.IsDeleted,
            book.OriginalFileName,
            !string.IsNullOrWhiteSpace(book.OriginalFileKey),
            chapters);
    }

    /// <inheritdoc />
    public async Task RetryBookProcessingAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await _db.Books
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);
        if (book is null)
        {
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        }
        if (book.Status != BookStatus.Failed)
        {
            throw new ConflictException("فقط کتاب‌های شکست‌خورده قابل تلاش مجدد هستند.");
        }

        var failedChapters = await _db.Chapters
            .Where(c => c.BookId == bookId && c.ProcessingStatus == ChapterProcessingStatus.Failed)
            .ToListAsync(cancellationToken);
        foreach (var chapter in failedChapters)
        {
            chapter.ProcessingStatus = ChapterProcessingStatus.Pending;
        }

        book.Status = BookStatus.Uploaded;
        book.ErrorMessage = null;
        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task TrashBookAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await _db.Books
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);
        if (book is null)
        {
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        }
        if (book.IsDeleted)
        {
            return;
        }
        book.IsDeleted = true;
        book.DeletedAt = _dateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task RestoreBookAsync(Guid bookId, CancellationToken cancellationToken = default)
    {
        var book = await _db.Books
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(b => b.Id == bookId, cancellationToken);
        if (book is null)
        {
            throw new NotFoundException("کتاب موردنظر یافت نشد.");
        }
        if (book.IsDeleted)
        {
            book.IsDeleted = false;
            book.DeletedAt = null;
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<AdminBookHealthIssueDto>> GetBooksHealthAsync(CancellationToken cancellationToken = default)
    {
        var books = await _db.Books
            .AsNoTracking()
            .Include(b => b.Chapters)
                .ThenInclude(c => c.Revisions)
            .ToListAsync(cancellationToken);

        var threshold = _dateTime.UtcNow.AddHours(-1);
        var issues = new List<AdminBookHealthIssueDto>();

        foreach (var book in books)
        {
            // فایل مفقود
            var fileMissing = string.IsNullOrWhiteSpace(book.OriginalFileKey);
            if (!fileMissing && _bookFileStorage is not null)
            {
                try
                {
                    using var stream = _bookFileStorage.Open(book.OriginalFileKey!);
                    _ = stream;
                }
                catch
                {
                    fileMissing = true;
                }
            }
            if (fileMissing)
            {
                issues.Add(new AdminBookHealthIssueDto(book.Id, book.Title, "MissingFile", "فایل اصلی کتاب مفقود یا نامعتبر است."));
            }

            // شمارندهٔ ناسازگار
            var readyChapters = book.Chapters.Count(c => c.ProcessingStatus == ChapterProcessingStatus.Ready);
            if (book.TotalChunks != book.Chapters.Count || book.ProcessedChunks != readyChapters)
            {
                issues.Add(new AdminBookHealthIssueDto(book.Id, book.Title, "CounterMismatch", $"TotalChunks={book.TotalChunks}, Chapters={book.Chapters.Count}, ProcessedChunks={book.ProcessedChunks}, Ready={readyChapters}."));
            }

            // فصل بی‌نسخه (در صورت نقض قاعده: فصل بررسی‌شده بدون نسخهٔ ذخیره‌شده)
            foreach (var chapter in book.Chapters)
            {
                if (chapter.IsReviewed && (chapter.Revisions is null || chapter.Revisions.Count == 0))
                {
                    issues.Add(new AdminBookHealthIssueDto(book.Id, book.Title, "ChapterWithoutRevision", $"فصل «{chapter.Title}» بررسی‌شده ولی نسخهٔ ذخیره‌شده ندارد."));
                }
            }

            // پردازش متوقف طبق آستانه (1 ساعت)
            if ((book.Status == BookStatus.Uploaded || book.Status == BookStatus.Processing) && book.CreatedAt < threshold)
            {
                issues.Add(new AdminBookHealthIssueDto(book.Id, book.Title, "StalledProcessing", "پردازش کتاب متوقف یا نیمه‌کاره مانده است."));
            }
            if (book.Status == BookStatus.Failed)
            {
                issues.Add(new AdminBookHealthIssueDto(book.Id, book.Title, "ProcessingFailed", book.ErrorMessage ?? "پردازش کتاب شکست خورده است."));
            }
        }

        return issues;
    }

    /// <inheritdoc />
    public async Task<PrintDefaultDto?> GetPrintDefaultAsync(CancellationToken cancellationToken = default)
    {
        var latest = await _db.PrintDefaultSettings
            .AsNoTracking()
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);
        return latest is null ? null : MapPrintDefault(latest);
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<PrintDefaultDto>> GetPrintDefaultHistoryAsync(CancellationToken cancellationToken = default)
    {
        var items = await _db.PrintDefaultSettings
            .AsNoTracking()
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync(cancellationToken);
        return items.Select(MapPrintDefault).ToList();
    }

    /// <inheritdoc />
    public async Task<PrintDefaultDto> SavePrintDefaultAsync(SavePrintDefaultRequest request, CancellationToken cancellationToken = default)
    {
        var latest = await _db.PrintDefaultSettings
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        if (request.ExpectedRevision is Guid expected && latest is not null && latest.Revision != expected)
        {
            throw new ConflictException("تنظیمات پیش‌فرض تغییر کرده است؛ دوباره دریافت کنید.");
        }

        var entity = new PrintDefaultSetting
        {
            SettingsJson = request.SettingsJson ?? "{}",
            Revision = Guid.NewGuid(),
            Version = (latest?.Version ?? 0) + 1,
            CreatedById = _currentUser?.UserId
        };
        _db.PrintDefaultSettings.Add(entity);
        await _db.SaveChangesAsync(cancellationToken);
        return MapPrintDefault(entity);
    }

    /// <inheritdoc />
    public async Task ResetPrintDefaultAsync(CancellationToken cancellationToken = default)
    {
        var latest = await _db.PrintDefaultSettings
            .OrderByDescending(p => p.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

        var entity = new PrintDefaultSetting
        {
            SettingsJson = "{}",
            Revision = Guid.NewGuid(),
            Version = (latest?.Version ?? 0) + 1,
            CreatedById = _currentUser?.UserId
        };
        _db.PrintDefaultSettings.Add(entity);
        await _db.SaveChangesAsync(cancellationToken);
    }

    private static PrintDefaultDto MapPrintDefault(PrintDefaultSetting entity) => new(
        entity.Id,
        entity.SettingsJson,
        entity.Revision,
        entity.Version,
        entity.CreatedAt);

    /// <inheritdoc />
    public async Task<AdminDashboardDto> GetDashboardAsync(CancellationToken cancellationToken = default)
    {
        var activeUsers = await _db.Users.AsNoTracking().CountAsync(u => u.IsActive, cancellationToken);
        var books = await _db.Books.AsNoTracking().ToListAsync(cancellationToken);
        var totalRevisions = await _db.ChapterRevisions.AsNoTracking().CountAsync(cancellationToken);
        var failed = books.Count(b => b.Status == BookStatus.Failed);
        var byStatus = books
            .GroupBy(b => b.Status.ToString())
            .ToDictionary(g => g.Key, g => g.Count());
        return new AdminDashboardDto(activeUsers, books.Count, failed, totalRevisions, byStatus);
    }

    /// <inheritdoc />
    public async Task<AdminTrendDto> GetTrendAsync(int days, CancellationToken cancellationToken = default)
    {
        if (days < 1) days = 7;
        if (days > 90) days = 90;
        var tz = TimeZoneInfo.FindSystemTimeZoneById("Asia/Tehran");
        var nowTehran = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, tz).Date;
        var fromTehran = nowTehran.AddDays(-(days - 1));
        var fromUtc = TimeZoneInfo.ConvertTimeToUtc(fromTehran, tz);

        var books = await _db.Books.AsNoTracking()
            .Where(b => b.CreatedAt >= fromUtc)
            .Select(b => b.CreatedAt)
            .ToListAsync(cancellationToken);
        var revisions = await _db.ChapterRevisions.AsNoTracking()
            .Where(r => r.CreatedAt >= fromUtc)
            .Select(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

        var points = new List<AdminTrendPointDto>(days);
        for (int i = 0; i < days; i++)
        {
            var dayTehran = fromTehran.AddDays(i);
            var nextDayTehran = dayTehran.AddDays(1);
            var nextDayUtc = TimeZoneInfo.ConvertTimeToUtc(nextDayTehran, tz);
            var dayUtc = TimeZoneInfo.ConvertTimeToUtc(dayTehran, tz);
            var booksCount = books.Count(d => d >= dayUtc && d < nextDayUtc);
            var revCount = revisions.Count(d => d >= dayUtc && d < nextDayUtc);
            points.Add(new AdminTrendPointDto(dayTehran.ToString("yyyy-MM-dd"), booksCount, revCount));
        }
        return new AdminTrendDto(points);
    }

    /// <inheritdoc />
    public Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken = default) =>
        AuditGuardedAsync(
            AuditOperations.UserCreate,
            "User",
            async () =>
            {
                await _createUserValidator.ValidateAndThrowAsync(request, cancellationToken);

                var username = request.Username.Trim();
                var email = request.Email.Trim().ToLowerInvariant();

                if (await _db.Users.AnyAsync(u => u.Username.ToLower() == username.ToLower(), cancellationToken))
                {
                    throw new ConflictException("کاربری با این نام کاربری از قبل وجود دارد.");
                }

                if (await _db.Users.AnyAsync(u => u.Email.ToLower() == email, cancellationToken))
                {
                    throw new ConflictException("کاربری با این ایمیل از قبل وجود دارد.");
                }

                var assignedRoles = await ResolveRolesAsync(request.RoleIds, cancellationToken);
                await EnsureActorCanGrantAsync(
                    assignedRoles.SelectMany(r => r.RolePermissions.Select(rp => rp.Permission.Key)),
                    cancellationToken);

                // کاربر بدون نقشِ مشخص، به‌طور پیش‌فرض عضو پنل سایت می‌شود (نقش سیستمی Member).
                if (assignedRoles.Count == 0)
                {
                    var memberRole = await _db.Roles
                        .Include(r => r.RolePermissions)
                            .ThenInclude(rp => rp.Permission)
                        .Include(r => r.RoleMenuItems)
                            .ThenInclude(rm => rm.MenuItem)
                        .FirstOrDefaultAsync(r => r.Name == MemberRoleName, cancellationToken);

                    if (memberRole is not null)
                    {
                        assignedRoles.Add(memberRole);
                    }
                }

                var user = new User
                {
                    Username = username,
                    Email = email,
                    PasswordHash = _passwordHasher.Hash(request.Password),
                    FullName = request.FullName.Trim(),
                    IsActive = true
                };

                var now = _dateTime.UtcNow;
                foreach (var role in assignedRoles)
                {
                    user.UserRoles.Add(new UserRole
                    {
                        UserId = user.Id,
                        RoleId = role.Id,
                        AssignedAt = now
                    });
                }

                _db.Users.Add(user);
                await _db.SaveChangesAsync(cancellationToken);

                return MapUserFromRoles(user, assignedRoles);
            },
            user => user.Id.ToString(),
            user => new Dictionary<string, string?>
            {
                ["username"] = user.Username,
                ["roles"] = string.Join(',', user.Roles)
            },
            cancellationToken);

    /// <inheritdoc />
    public async Task<UserDto> UpdateUserStatusAsync(Guid userId, UpdateUserStatusRequest request, CancellationToken cancellationToken = default)
    {
        return await AuditGuardedAsync(
            AuditOperations.UserStatusChange,
            "User",
            async () =>
        {
            if (!request.IsActive && _currentUser?.UserId == userId)
            {
                throw new ForbiddenAccessException();
            }

            var user = await _db.Users
                .IncludeIdentityGraph()
                .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

            if (user is null)
            {
                throw new NotFoundException("کاربر موردنظر یافت نشد.");
            }

            if (!request.IsActive)
            {
                await EnsureEffectiveAdminRemainsAsync(
                    deactivatedUserId: userId,
                    userOverride: null,
                    roleOverride: null,
                    deletedRoleId: null,
                    cancellationToken);
            }

            user.IsActive = request.IsActive;
            if (!request.IsActive)
            {
                // غیرفعال‌سازی، همه نشست‌های فعال کاربر را باطل می‌کند.
                var now = _dateTime.UtcNow;
                var activeTokens = await _db.RefreshTokens
                    .Where(t => t.UserId == userId && t.RevokedAt == null)
                    .ToListAsync(cancellationToken);
                foreach (var token in activeTokens)
                {
                    token.RevokedAt = now;
                }
            }

            await _db.SaveChangesAsync(cancellationToken);

            return MapUser(user);
            },
            user => user.Id.ToString(),
            user => new Dictionary<string, string?> { ["isActive"] = user.IsActive.ToString() },
            cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserDto> ReplaceUserRolesAsync(Guid userId, ReplaceUserRolesRequest request, CancellationToken cancellationToken = default)
    {
        return await AuditGuardedAsync(
            AuditOperations.UserRoleAssign,
            "User",
            async () =>
        {
            await _replaceUserRolesValidator.ValidateAndThrowAsync(request, cancellationToken);

            if (_currentUser?.UserId == userId)
            {
                throw new ForbiddenAccessException();
            }

            var user = await _db.Users
                .IncludeIdentityGraph()
                .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

            if (user is null)
            {
                throw new NotFoundException("کاربر موردنظر یافت نشد.");
            }

            var assignedRoles = await ResolveRolesAsync(request.RoleIds, cancellationToken);
            var newPermissions = assignedRoles
                .SelectMany(r => r.RolePermissions.Select(rp => rp.Permission.Key))
                .Distinct(StringComparer.Ordinal)
                .ToList();
            await EnsureActorCanGrantAsync(newPermissions, cancellationToken);
            await EnsureEffectiveAdminRemainsAsync(
                deactivatedUserId: null,
                userOverride: (userId, newPermissions),
                roleOverride: null,
                deletedRoleId: null,
                cancellationToken);

            user.UserRoles.Clear();
            var now = _dateTime.UtcNow;
            foreach (var role in assignedRoles)
            {
                user.UserRoles.Add(new UserRole
                {
                    UserId = user.Id,
                    RoleId = role.Id,
                    AssignedAt = now
                });
            }

            await _db.SaveChangesAsync(cancellationToken);

            return MapUserFromRoles(user, assignedRoles);
            },
            user => user.Id.ToString(),
            user => new Dictionary<string, string?> { ["roles"] = string.Join(',', user.Roles) },
            cancellationToken);
    }

    private async Task<List<Role>> ResolveRolesAsync(IReadOnlyList<Guid>? roleIds, CancellationToken cancellationToken)
    {
        if (roleIds is null || roleIds.Count == 0)
        {
            return [];
        }

        var distinctIds = roleIds.Distinct().ToList();
        var roles = await _db.Roles
            .Include(r => r.RolePermissions)
                .ThenInclude(rp => rp.Permission)
            .Include(r => r.RoleMenuItems)
                .ThenInclude(rm => rm.MenuItem)
            .Where(r => distinctIds.Contains(r.Id))
            .ToListAsync(cancellationToken);

        if (roles.Count != distinctIds.Count)
        {
            throw new ValidationException("برخی نقش‌های ارسالی در سامانه وجود ندارند.");
        }

        return roles;
    }

    private Task<T> RunAdminGuardedAsync<T>(Func<Task<T>> action, CancellationToken cancellationToken) =>
        _db.ExecuteSerializedAdminMutationAsync(action, cancellationToken);

    /// <summary>
    /// اجرای تغییر حساس با قفل/تراکنش و ثبت اتمیک رویداد موفق در همان تراکنش.
    /// رد دسترسی یا شکست اعتبارسنجی/تعارض/یافت‌نشدن، پس از پاک‌کردن تغییرات ذخیره‌نشده،
    /// در رویداد جداگانه‌ای با نتیجهٔ Denied/Failed ثبت می‌شود و هیچ موفقیت کاذبی نمی‌سازد.
    /// </summary>
    private async Task<T> AuditGuardedAsync<T>(
        string operation,
        string targetType,
        Func<Task<T>> action,
        Func<T, string?> targetIdSelector,
        Func<T, IReadOnlyDictionary<string, string?>?>? metadataSelector,
        CancellationToken cancellationToken)
    {
        try
        {
            return await RunAdminGuardedAsync(async () =>
            {
                var result = await action();
                if (_auditLog is not null)
                {
                    await _auditLog.RecordAsync(
                        new AuditLogRecord(
                            operation,
                            targetType,
                            targetIdSelector(result),
                            AuditOutcomes.Success,
                            Metadata: metadataSelector?.Invoke(result)),
                        cancellationToken);
                }

                return result;
            }, cancellationToken);
        }
        catch (Exception exception) when (exception is ForbiddenAccessException or ValidationException or ConflictException or NotFoundException)
        {
            if (_auditLog is not null)
            {
                _db.ResetChangeTracker();
                var outcome = exception is ForbiddenAccessException ? AuditOutcomes.Denied : AuditOutcomes.Failed;
                var reason = exception switch
                {
                    ForbiddenAccessException => "عدم مجوز کافی",
                    ValidationException validation => validation.Errors.FirstOrDefault()?.ErrorMessage,
                    _ => exception.Message
                };
                await _auditLog.RecordAsync(
                    new AuditLogRecord(operation, targetType, null, outcome, reason),
                    cancellationToken);
            }

            throw;
        }
    }

    /// <summary>عامل نمی‌تواند مجوزی را اعطا کند که خودش در لحظه ندارد (جلوگیری از ارتقای سطح دسترسی).</summary>
    private async Task EnsureActorCanGrantAsync(IEnumerable<string> requestedKeys, CancellationToken cancellationToken)
    {
        if (_currentUser?.UserId is not Guid actorId)
        {
            return;
        }

        var actorKeys = await _db.UserRoles
            .AsNoTracking()
            .Where(ur => ur.UserId == actorId)
            .SelectMany(ur => ur.Role.RolePermissions.Select(rp => rp.Permission.Key))
            .Distinct()
            .ToListAsync(cancellationToken);

        var missing = requestedKeys
            .Distinct(StringComparer.Ordinal)
            .Where(key => !actorKeys.Contains(key, StringComparer.Ordinal))
            .ToList();

        if (missing.Count > 0)
        {
            throw new ForbiddenAccessException();
        }
    }

    private static bool IsEffectiveAdmin(IEnumerable<string> permissionKeys)
    {
        var keys = permissionKeys as ISet<string> ?? permissionKeys.ToHashSet(StringComparer.Ordinal);
        return keys.Contains(Permissions.AdminAccess)
            && (keys.Contains(Permissions.UsersManage) || keys.Contains(Permissions.RolesManage));
    }

    /// <summary>
    /// محافظت از آخرین مدیر مؤثر: اگر پیش از تغییر دست‌کم یک مدیر مؤثر فعال وجود داشته باشد،
    /// نتیجهٔ تغییر نباید تعداد آن‌ها را به صفر برساند. مدیر مؤثر = کاربر فعال با Admin.Access
    /// و دست‌کم یکی از Users.Manage یا Roles.Manage.
    /// </summary>
    private async Task EnsureEffectiveAdminRemainsAsync(
        Guid? deactivatedUserId,
        (Guid UserId, IReadOnlyCollection<string> Permissions)? userOverride,
        (Guid RoleId, IReadOnlyCollection<string> Permissions)? roleOverride,
        Guid? deletedRoleId,
        CancellationToken cancellationToken)
    {
        var activeUsers = await _db.Users
            .AsNoTracking()
            .IncludeIdentityGraph()
            .Where(u => u.IsActive)
            .ToListAsync(cancellationToken);

        var beforeCount = activeUsers.Count(user => IsEffectiveAdmin(
            user.UserRoles.SelectMany(ur => ur.Role.RolePermissions.Select(rp => rp.Permission.Key))));

        if (beforeCount == 0)
        {
            return;
        }

        var afterCount = 0;
        foreach (var user in activeUsers)
        {
            if (deactivatedUserId == user.Id)
            {
                continue;
            }

            HashSet<string> keys;
            if (userOverride is { } uo && uo.UserId == user.Id)
            {
                keys = uo.Permissions.ToHashSet(StringComparer.Ordinal);
            }
            else
            {
                keys = [];
                foreach (var userRole in user.UserRoles)
                {
                    if (deletedRoleId == userRole.RoleId)
                    {
                        continue;
                    }

                    IEnumerable<string> roleKeys = roleOverride is { } ro && ro.RoleId == userRole.RoleId
                        ? ro.Permissions
                        : userRole.Role.RolePermissions.Select(rp => rp.Permission.Key);
                    keys.UnionWith(roleKeys);
                }
            }

            if (IsEffectiveAdmin(keys))
            {
                afterCount++;
            }
        }

        if (afterCount == 0)
        {
            throw new ValidationException("حداقل یک مدیر مؤثر فعال باید در سامانه باقی بماند.");
        }
    }

    private static UserDto MapUser(User user) =>
        MapUserFromRoles(user, user.UserRoles.Select(ur => ur.Role).ToList());

    private static UserDto MapUserFromRoles(User user, IReadOnlyList<Role> roles) => new(
        user.Id,
        user.Username,
        user.Email,
        user.FullName,
        user.IsActive,
        roles
            .Select(r => r.Name)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(n => n, StringComparer.Ordinal)
            .ToList(),
        roles
            .SelectMany(r => r.RolePermissions)
            .Select(rp => rp.Permission.Key)
            .Distinct(StringComparer.Ordinal)
            .OrderBy(k => k, StringComparer.Ordinal)
            .ToList(),
        // منوهای دو پنل جداگانه برمی‌گردند؛ پنل سایت و پنل مدیریت هرگز ترکیب نمی‌شوند.
        MenuTreeBuilder.Resolve(roles, MenuArea.Site),
        MenuTreeBuilder.Resolve(roles, MenuArea.Admin),
        user.MustChangePassword);
}
