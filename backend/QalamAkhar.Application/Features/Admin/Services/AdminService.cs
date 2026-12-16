using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Admin.DTOs;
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
    private readonly IValidator<ReplaceUserRolesRequest> _replaceUserRolesValidator;

    public AdminService(
        IApplicationDbContext db,
        IPasswordHasher passwordHasher,
        IDateTime dateTime,
        IValidator<CreateRoleRequest> createRoleValidator,
        IValidator<UpdateRoleRequest> updateRoleValidator,
        IValidator<ReplaceRolePermissionsRequest> replaceRolePermissionsValidator,
        IValidator<CreateUserRequest> createUserValidator,
        IValidator<ReplaceUserRolesRequest> replaceUserRolesValidator)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _dateTime = dateTime;
        _createRoleValidator = createRoleValidator;
        _updateRoleValidator = updateRoleValidator;
        _replaceRolePermissionsValidator = replaceRolePermissionsValidator;
        _createUserValidator = createUserValidator;
        _replaceUserRolesValidator = replaceUserRolesValidator;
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
    public async Task<RoleDto> CreateRoleAsync(CreateRoleRequest request, CancellationToken cancellationToken = default)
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
    }

    /// <inheritdoc />
    public async Task<RoleDto> UpdateRoleAsync(Guid roleId, UpdateRoleRequest request, CancellationToken cancellationToken = default)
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
    }

    /// <inheritdoc />
    public async Task DeleteRoleAsync(Guid roleId, CancellationToken cancellationToken = default)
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

        _db.Roles.Remove(role);
        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <inheritdoc />
    public async Task<RoleDto> ReplaceRolePermissionsAsync(Guid roleId, ReplaceRolePermissionsRequest request, CancellationToken cancellationToken = default)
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
        var validIds = await _db.Permissions
            .Where(p => requestedIds.Contains(p.Id))
            .Select(p => p.Id)
            .ToListAsync(cancellationToken);

        var missingIds = requestedIds.Except(validIds).ToList();
        if (missingIds.Count > 0)
        {
            throw new ValidationException("برخی مجوزهای ارسالی در سامانه وجود ندارند.");
        }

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
    }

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
    public async Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken cancellationToken = default)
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
    }

    /// <inheritdoc />
    public async Task<UserDto> UpdateUserStatusAsync(Guid userId, UpdateUserStatusRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _db.Users
            .IncludeIdentityGraph()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null)
        {
            throw new NotFoundException("کاربر موردنظر یافت نشد.");
        }

        user.IsActive = request.IsActive;
        await _db.SaveChangesAsync(cancellationToken);

        return MapUser(user);
    }

    /// <inheritdoc />
    public async Task<UserDto> ReplaceUserRolesAsync(Guid userId, ReplaceUserRolesRequest request, CancellationToken cancellationToken = default)
    {
        await _replaceUserRolesValidator.ValidateAndThrowAsync(request, cancellationToken);

        var user = await _db.Users
            .IncludeIdentityGraph()
            .SingleOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user is null)
        {
            throw new NotFoundException("کاربر موردنظر یافت نشد.");
        }

        var assignedRoles = await ResolveRolesAsync(request.RoleIds, cancellationToken);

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
