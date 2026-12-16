using Microsoft.EntityFrameworkCore;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests;

/// <summary>
/// ابزارهای مشترک ساخت پایگاه داده InMemory و درج داده‌های آزمایشی.
/// </summary>
internal static class TestDb
{
    /// <summary>ساخت AppDbContext جدید با فراهم‌کننده InMemory (هر بار پایگاه داده جدید).</summary>
    public static AppDbContext Create()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;

        return new AppDbContext(options);
    }

    /// <summary>افزودن مجوز آزمایشی.</summary>
    public static Permission AddPermission(AppDbContext db, string key)
    {
        var permission = new Permission
        {
            Key = key,
            Group = "Test",
            Description = $"مجوز آزمایشی {key}"
        };

        db.Permissions.Add(permission);
        return permission;
    }

    /// <summary>افزودن نقش آزمایشی با مجوزهای مشخص‌شده.</summary>
    public static Role AddRole(AppDbContext db, string name, bool isSystemRole = false, params Permission[] permissions)
    {
        var role = new Role
        {
            Name = name,
            IsSystemRole = isSystemRole
        };

        foreach (var permission in permissions)
        {
            role.RolePermissions.Add(new RolePermission
            {
                RoleId = role.Id,
                PermissionId = permission.Id,
                GrantedAt = DateTime.UtcNow
            });
        }

        db.Roles.Add(role);
        return role;
    }

    /// <summary>افزودن منوی آزمایشی (با والد، مجوز اختیاری و ناحیه).</summary>
    public static MenuItem AddMenu(
        AppDbContext db,
        string title,
        string path,
        string? requiredPermission = null,
        MenuItem? parent = null,
        int sortOrder = 0,
        bool isActive = true,
        MenuArea area = MenuArea.Site)
    {
        var menu = new MenuItem
        {
            Title = title,
            Path = path,
            Icon = "Menu",
            SortOrder = sortOrder,
            ParentId = parent?.Id,
            RequiredPermission = requiredPermission,
            Area = area,
            IsActive = isActive
        };

        db.MenuItems.Add(menu);
        return menu;
    }

    /// <summary>تخصیص یک منو به نقش آزمایشی.</summary>
    public static void AssignMenu(Role role, MenuItem menu) =>
        role.RoleMenuItems.Add(new RoleMenuItem
        {
            RoleId = role.Id,
            MenuItemId = menu.Id,
            GrantedAt = DateTime.UtcNow,
            MenuItem = menu
        });

    /// <summary>افزودن کاربر آزمایشی با رمز عبور و نقش‌های مشخص‌شده.</summary>
    public static User AddUser(AppDbContext db, string username, string password, bool isActive = true, params Role[] roles)
    {
        var user = new User
        {
            Username = username,
            Email = $"{username}@test.local",
            FullName = $"کاربر {username}",
            IsActive = isActive,
            PasswordHash = new PasswordHasher().Hash(password)
        };

        foreach (var role in roles)
        {
            user.UserRoles.Add(new UserRole
            {
                UserId = user.Id,
                RoleId = role.Id,
                AssignedAt = DateTime.UtcNow
            });
        }

        db.Users.Add(user);
        return user;
    }
}
