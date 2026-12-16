using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Menus.DTOs;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Menus.Services;

/// <summary>
/// پیاده‌سازی سرویس مدیریت منوهای ناوبری و تخصیص منو به نقش‌ها.
/// </summary>
public sealed class MenuService : IMenuService
{
    private readonly IApplicationDbContext _db;
    private readonly IDateTime _dateTime;
    private readonly IValidator<CreateMenuItemRequest> _createValidator;
    private readonly IValidator<UpdateMenuItemRequest> _updateValidator;
    private readonly IValidator<ReplaceRoleMenusRequest> _replaceRoleMenusValidator;

    public MenuService(
        IApplicationDbContext db,
        IDateTime dateTime,
        IValidator<CreateMenuItemRequest> createValidator,
        IValidator<UpdateMenuItemRequest> updateValidator,
        IValidator<ReplaceRoleMenusRequest> replaceRoleMenusValidator)
    {
        _db = db;
        _dateTime = dateTime;
        _createValidator = createValidator;
        _updateValidator = updateValidator;
        _replaceRoleMenusValidator = replaceRoleMenusValidator;
    }

    /// <inheritdoc />
    public async Task<IReadOnlyList<MenuItemDto>> GetMenusAsync(CancellationToken cancellationToken = default)
    {
        var menus = await _db.MenuItems
            .AsNoTracking()
            .Include(m => m.RoleMenuItems)
            .ToListAsync(cancellationToken);

        var roleIdsByMenu = menus.ToDictionary(
            menu => menu.Id,
            menu => (IReadOnlyList<Guid>)menu.RoleMenuItems
                .Select(rm => rm.RoleId)
                .OrderBy(id => id)
                .ToList());

        var childrenByParent = menus
            .GroupBy(m => m.ParentId ?? Guid.Empty)
            .ToDictionary(
                group => group.Key,
                group => group
                    .OrderBy(m => m.SortOrder)
                    .ThenBy(m => m.Title, StringComparer.Ordinal)
                    .ToList());

        List<MenuItemDto> BuildLevel(Guid parentId, HashSet<Guid> path)
        {
            if (!childrenByParent.TryGetValue(parentId, out var children))
            {
                return [];
            }

            var result = new List<MenuItemDto>(children.Count);
            foreach (var menu in children)
            {
                if (!path.Add(menu.Id))
                {
                    continue;
                }

                result.Add(new MenuItemDto(
                    menu.Id,
                    menu.Title,
                    menu.Path,
                    menu.Icon,
                    menu.SortOrder,
                    menu.ParentId,
                    menu.RequiredPermission,
                    menu.Area,
                    menu.IsActive,
                    roleIdsByMenu[menu.Id],
                    BuildLevel(menu.Id, path)));

                path.Remove(menu.Id);
            }

            return result;
        }

        return BuildLevel(Guid.Empty, []);
    }

    /// <inheritdoc />
    public async Task<MenuItemDto> CreateMenuAsync(CreateMenuItemRequest request, CancellationToken cancellationToken = default)
    {
        await _createValidator.ValidateAndThrowAsync(request, cancellationToken);

        var title = request.Title.Trim();
        var path = request.Path.Trim();

        if (await _db.MenuItems.AnyAsync(m => m.Path.ToLower() == path.ToLower(), cancellationToken))
        {
            throw new ConflictException("منویی با این مسیر از قبل وجود دارد.");
        }

        var permission = NormalizeOptional(request.RequiredPermission);
        await EnsurePermissionExistsAsync(permission, cancellationToken);

        if (request.ParentId is { } parentId)
        {
            var parent = await _db.MenuItems.AsNoTracking()
                .SingleOrDefaultAsync(m => m.Id == parentId, cancellationToken);

            if (parent is null)
            {
                throw new ValidationException("منوی والد انتخاب‌شده یافت نشد.");
            }

            if (parent.Area != request.Area)
            {
                throw new ValidationException("زیرمنو باید در همان ناحیهٔ والد (سایت یا مدیریت) قرار گیرد.");
            }
        }

        var menu = new MenuItem
        {
            Title = title,
            Path = path,
            Icon = NormalizeOptional(request.Icon),
            SortOrder = request.SortOrder,
            ParentId = request.ParentId,
            RequiredPermission = permission,
            Area = request.Area,
            IsActive = request.IsActive
        };

        _db.MenuItems.Add(menu);
        await _db.SaveChangesAsync(cancellationToken);

        return MapSingle(menu);
    }

    /// <inheritdoc />
    public async Task<MenuItemDto> UpdateMenuAsync(Guid menuId, UpdateMenuItemRequest request, CancellationToken cancellationToken = default)
    {
        await _updateValidator.ValidateAndThrowAsync(request, cancellationToken);

        var menu = await _db.MenuItems
            .Include(m => m.RoleMenuItems)
            .SingleOrDefaultAsync(m => m.Id == menuId, cancellationToken);

        if (menu is null)
        {
            throw new NotFoundException("منوی موردنظر یافت نشد.");
        }

        var title = request.Title.Trim();
        var path = request.Path.Trim();

        if (await _db.MenuItems.AnyAsync(m => m.Path.ToLower() == path.ToLower() && m.Id != menuId, cancellationToken))
        {
            throw new ConflictException("منویی با این مسیر از قبل وجود دارد.");
        }

        var permission = NormalizeOptional(request.RequiredPermission);
        await EnsurePermissionExistsAsync(permission, cancellationToken);

        if (request.ParentId is { } parentId)
        {
            if (parentId == menuId)
            {
                throw new ValidationException("یک منو نمی‌تواند والد خودش باشد.");
            }

            var parent = await _db.MenuItems.AsNoTracking()
                .SingleOrDefaultAsync(m => m.Id == parentId, cancellationToken);

            if (parent is null)
            {
                throw new ValidationException("منوی والد انتخاب‌شده یافت نشد.");
            }

            if (parent.Area != request.Area)
            {
                throw new ValidationException("جابه‌جایی منو بین دو ناحیه (سایت/مدیریت) از طریق تغییر والد مجاز نیست.");
            }

            if (await WouldCreateCycleAsync(menuId, parentId, cancellationToken))
            {
                throw new ValidationException("انتخاب این والد باعث ایجاد چرخه در ساختار منوها می‌شود.");
            }
        }

        menu.Title = title;
        menu.Path = path;
        menu.Icon = NormalizeOptional(request.Icon);
        menu.SortOrder = request.SortOrder;
        menu.ParentId = request.ParentId;
        menu.RequiredPermission = permission;
        menu.Area = request.Area;
        menu.IsActive = request.IsActive;

        await _db.SaveChangesAsync(cancellationToken);

        return MapSingle(menu);
    }

    /// <inheritdoc />
    public async Task DeleteMenuAsync(Guid menuId, CancellationToken cancellationToken = default)
    {
        var menu = await _db.MenuItems
            .SingleOrDefaultAsync(m => m.Id == menuId, cancellationToken);

        if (menu is null)
        {
            throw new NotFoundException("منوی موردنظر یافت نشد.");
        }

        if (await _db.MenuItems.AnyAsync(m => m.ParentId == menuId, cancellationToken))
        {
            throw new ValidationException("ابتدا زیرمنوهای این منو را حذف یا جابه‌جا کنید.");
        }

        _db.MenuItems.Remove(menu);
        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task ReplaceRoleMenusAsync(Guid roleId, ReplaceRoleMenusRequest request, CancellationToken cancellationToken = default)
    {
        await _replaceRoleMenusValidator.ValidateAndThrowAsync(request, cancellationToken);

        var role = await _db.Roles
            .Include(r => r.RoleMenuItems)
            .SingleOrDefaultAsync(r => r.Id == roleId, cancellationToken);

        if (role is null)
        {
            throw new NotFoundException("نقش موردنظر یافت نشد.");
        }

        if (role.IsSystemRole)
        {
            throw new ValidationException("منوهای نقش سیستمی قابل تغییر نیست.");
        }

        var requestedIds = request.MenuItemIds.Distinct().ToList();
        var validIds = await _db.MenuItems
            .Where(m => requestedIds.Contains(m.Id))
            .Select(m => m.Id)
            .ToListAsync(cancellationToken);

        if (validIds.Count != requestedIds.Count)
        {
            throw new ValidationException("برخی منوهای ارسالی در سامانه وجود ندارند.");
        }

        role.RoleMenuItems.Clear();
        var now = _dateTime.UtcNow;
        foreach (var menuItemId in validIds)
        {
            role.RoleMenuItems.Add(new RoleMenuItem
            {
                RoleId = role.Id,
                MenuItemId = menuItemId,
                GrantedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    private async Task<bool> WouldCreateCycleAsync(Guid menuId, Guid parentId, CancellationToken cancellationToken)
    {
        var parentById = await _db.MenuItems
            .AsNoTracking()
            .Select(m => new { m.Id, m.ParentId })
            .ToDictionaryAsync(m => m.Id, m => m.ParentId, cancellationToken);

        var current = (Guid?)parentId;
        var visited = new HashSet<Guid>();

        while (current is { } candidate)
        {
            if (candidate == menuId || !visited.Add(candidate))
            {
                return true;
            }

            current = parentById.TryGetValue(candidate, out var next) ? next : null;
        }

        return false;
    }

    private async Task EnsurePermissionExistsAsync(string? permissionKey, CancellationToken cancellationToken)
    {
        if (permissionKey is null)
        {
            return;
        }

        if (!await _db.Permissions.AnyAsync(p => p.Key == permissionKey, cancellationToken))
        {
            throw new ValidationException("مجوز انتخاب‌شده در سامانه وجود ندارد.");
        }
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static MenuItemDto MapSingle(MenuItem menu) => new(
        menu.Id,
        menu.Title,
        menu.Path,
        menu.Icon,
        menu.SortOrder,
        menu.ParentId,
        menu.RequiredPermission,
        menu.Area,
        menu.IsActive,
        menu.RoleMenuItems.Select(rm => rm.RoleId).OrderBy(id => id).ToList(),
        []);
}
