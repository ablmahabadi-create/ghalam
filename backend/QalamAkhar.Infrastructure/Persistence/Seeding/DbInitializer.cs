using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using System.Security.Cryptography;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.Persistence.Seeding;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// مقداردهی اولیه پایگاه داده: اعمال Migration ها، درج مجوزها و منوهای پیش‌فرض
/// (در دو ناحیهٔ جداگانهٔ سایت و مدیریت)، ایجاد نقش‌های سیستمی «Admin» و «Member»
/// و ساخت کاربر پیش‌فرض مدیر.
/// اجرای این کلاس Idempotent است و در هر راه‌اندازی قابل فراخوانی مجدد می‌باشد.
/// </summary>
public sealed class DbInitializer
{
    private const string AdminRoleName = "Admin";
    private const string MemberRoleName = "Member";

    /// <summary>مجوزهای نقش عادی کاربر سایت (پنل ویراستار).</summary>
    private static readonly string[] MemberPermissions =
    [
        Permissions.SiteAccess,
        Permissions.DesksView,
        Permissions.LibraryView,
        Permissions.ReviewView
    ];

    private readonly AppDbContext _db;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IDateTime _dateTime;
    private readonly AdminSeedOptions _adminSeedOptions;
    private readonly ILogger<DbInitializer> _logger;
    private readonly IHostEnvironment? _environment;

    public DbInitializer(
        AppDbContext db,
        IPasswordHasher passwordHasher,
        IDateTime dateTime,
        IOptions<AdminSeedOptions> adminSeedOptions,
        ILogger<DbInitializer> logger,
        IHostEnvironment? environment = null)
    {
        _db = db;
        _passwordHasher = passwordHasher;
        _dateTime = dateTime;
        _adminSeedOptions = adminSeedOptions.Value;
        _logger = logger;
        _environment = environment;
    }

    /// <summary>اعمال ساختار پایگاه داده و درج داده‌های اولیه.</summary>
    public async Task InitializeAsync(CancellationToken cancellationToken = default)
    {
        await _db.Database.MigrateAsync(cancellationToken);
        await SeedAsync(cancellationToken);
    }

    /// <summary>درج داده‌های اولیه بدون اجرای migration؛ idempotent برای اجرای دوباره.</summary>
    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        await SeedPermissionsAsync(cancellationToken);
        await SeedAdminRoleAsync(cancellationToken);
        await SeedMemberRoleAsync(cancellationToken);
        await SeedMenusAsync(cancellationToken);
        await EnsureSiteAccessAsync(cancellationToken);
        await SeedAdminUserAsync(cancellationToken);
    }

    private async Task SeedPermissionsAsync(CancellationToken cancellationToken)
    {
        var existingKeys = await _db.Permissions
            .Select(p => p.Key)
            .ToListAsync(cancellationToken);

        var missing = PermissionSeed.All
            .Where(p => !existingKeys.Contains(p.Key))
            .ToList();

        if (missing.Count == 0)
        {
            return;
        }

        _db.Permissions.AddRange(missing.Select(p => new Permission
        {
            Key = p.Key,
            Group = p.Group,
            Description = p.Description
        }));

        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("مجوزهای اولیه درج شدند: {Count} مورد", missing.Count);
    }

    private async Task SeedAdminRoleAsync(CancellationToken cancellationToken)
    {
        var now = _dateTime.UtcNow;

        var adminRole = await _db.Roles
            .Include(r => r.RolePermissions)
            .FirstOrDefaultAsync(r => r.Name == AdminRoleName, cancellationToken);

        if (adminRole is null)
        {
            adminRole = new Role
            {
                Name = AdminRoleName,
                Description = "نقش سیستمی مدیر ارشد سامانه",
                IsSystemRole = true
            };

            _db.Roles.Add(adminRole);
            _logger.LogInformation("نقش سیستمی «Admin» ایجاد شد.");
        }

        var allPermissionIds = await _db.Permissions
            .Select(p => p.Id)
            .ToListAsync(cancellationToken);

        var grantedIds = adminRole.RolePermissions
            .Select(rp => rp.PermissionId)
            .ToHashSet();

        foreach (var permissionId in allPermissionIds.Where(id => !grantedIds.Contains(id)))
        {
            adminRole.RolePermissions.Add(new RolePermission
            {
                RoleId = adminRole.Id,
                PermissionId = permissionId,
                GrantedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// ایجاد نقش سیستمی «Member»: دسترسی به پنل سایت (ویراستار) بدون مجوزهای مدیریتی.
    /// کاربران جدید بدون نقشِ مشخص، هنگام ساخت به این نقش تخصیص می‌یابند.
    /// </summary>
    private async Task SeedMemberRoleAsync(CancellationToken cancellationToken)
    {
        var now = _dateTime.UtcNow;

        var memberRole = await _db.Roles
            .Include(r => r.RolePermissions)
                .ThenInclude(rp => rp.Permission)
            .FirstOrDefaultAsync(r => r.Name == MemberRoleName, cancellationToken);

        if (memberRole is null)
        {
            memberRole = new Role
            {
                Name = MemberRoleName,
                Description = "نقش سیستمی کاربر عادی پنل سایت (ویراستار)",
                IsSystemRole = true
            };

            _db.Roles.Add(memberRole);
            _logger.LogInformation("نقش سیستمی «Member» ایجاد شد.");
        }

        var permissionKeys = memberRole.RolePermissions
            .Where(rp => rp.Permission is not null)
            .Select(rp => rp.Permission.Key)
            .ToHashSet(StringComparer.Ordinal);

        var missingKeys = MemberPermissions
            .Where(key => !permissionKeys.Contains(key))
            .ToList();

        if (missingKeys.Count == 0)
        {
            return;
        }

        var permissionsToAdd = await _db.Permissions
            .Where(p => missingKeys.Contains(p.Key))
            .ToListAsync(cancellationToken);

        foreach (var permission in permissionsToAdd)
        {
            memberRole.RolePermissions.Add(new RolePermission
            {
                RoleId = memberRole.Id,
                PermissionId = permission.Id,
                GrantedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("مجوزهای پنل سایت به نقش «Member» تخصیص یافت: {Count} مورد", permissionsToAdd.Count);
    }

    private async Task SeedMenusAsync(CancellationToken cancellationToken)
    {
        var now = _dateTime.UtcNow;
        var existingMenus = await _db.MenuItems.ToListAsync(cancellationToken);

        // مسیر قدیمی نسخه‌های اسناد آزاد دیگر در رابط کاربری وجود ندارد.
        // اتصال‌های نقش‌ها ابتدا پاک می‌شوند تا محدودیت کلید خارجی نقض نشود.
        var obsoleteMenus = existingMenus
            .Where(menu => string.Equals(
                menu.Path,
                "/docs/versions",
                StringComparison.OrdinalIgnoreCase))
            .ToList();

        if (obsoleteMenus.Count > 0)
        {
            var obsoleteMenuIds = obsoleteMenus
                .Select(menu => menu.Id)
                .ToHashSet();

            var obsoleteAssignments = await _db.RoleMenuItems
                .Where(item => obsoleteMenuIds.Contains(item.MenuItemId))
                .ToListAsync(cancellationToken);

            _db.RoleMenuItems.RemoveRange(obsoleteAssignments);
            _db.MenuItems.RemoveRange(obsoleteMenus);
            await _db.SaveChangesAsync(cancellationToken);

            existingMenus.RemoveAll(menu => obsoleteMenuIds.Contains(menu.Id));
            _logger.LogInformation(
                "منوی قدیمی تاریخچهٔ نسخه‌ها و اتصال‌های آن حذف شد: {Count} مورد",
                obsoleteMenus.Count);
        }

        var menuByPath = existingMenus.ToDictionary(m => m.Path, StringComparer.OrdinalIgnoreCase);
        var addedCount = 0;

        foreach (var seed in MenuSeed.All)
        {
            if (menuByPath.ContainsKey(seed.Path))
            {
                continue;
            }

            Guid? parentId = null;
            if (seed.ParentPath is not null)
            {
                if (!menuByPath.TryGetValue(seed.ParentPath, out var parent))
                {
                    _logger.LogWarning("منوی والد «{ParentPath}» یافت نشد؛ منوی «{Path}» درج نشد.", seed.ParentPath, seed.Path);
                    continue;
                }

                parentId = parent.Id;
            }

            var menu = new MenuItem
            {
                Title = seed.Title,
                Path = seed.Path,
                Icon = seed.Icon,
                SortOrder = seed.SortOrder,
                ParentId = parentId,
                RequiredPermission = seed.RequiredPermission,
                Area = seed.Area,
                IsActive = true
            };

            _db.MenuItems.Add(menu);
            menuByPath[menu.Path] = menu;
            addedCount++;
        }

        if (addedCount > 0)
        {
            await _db.SaveChangesAsync(cancellationToken);
            _logger.LogInformation("منوهای پیش‌فرض درج شدند: {Count} مورد", addedCount);
        }

        var adminRole = await _db.Roles
            .Include(r => r.RoleMenuItems)
            .FirstOrDefaultAsync(r => r.Name == AdminRoleName, cancellationToken);

        if (adminRole is null)
        {
            _logger.LogWarning("نقش «Admin» یافت نشد؛ تخصیص منوها انجام نشد.");
            return;
        }

        var assignedIds = adminRole.RoleMenuItems
            .Select(rm => rm.MenuItemId)
            .ToHashSet();

        var unassigned = menuByPath.Values
            .Where(menu => !assignedIds.Contains(menu.Id))
            .ToList();

        if (unassigned.Count == 0)
        {
            return;
        }

        foreach (var menu in unassigned)
        {
            adminRole.RoleMenuItems.Add(new RoleMenuItem
            {
                RoleId = adminRole.Id,
                MenuItemId = menu.Id,
                GrantedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("منوها به نقش «Admin» تخصیص یافتند: {Count} مورد", unassigned.Count);

        await AssignSiteMenusToMemberAsync(menuByPath.Values, cancellationToken);
    }

    /// <summary>تخصیص منوهای ناحیهٔ سایت به نقش «Member» تا کاربران عادی ناوبری پنل سایت را داشته باشند.</summary>
    private async Task AssignSiteMenusToMemberAsync(IEnumerable<MenuItem> menus, CancellationToken cancellationToken)
    {
        var memberRole = await _db.Roles
            .Include(r => r.RoleMenuItems)
            .FirstOrDefaultAsync(r => r.Name == MemberRoleName, cancellationToken);

        if (memberRole is null)
        {
            _logger.LogWarning("نقش «Member» یافت نشد؛ تخصیص منوهای سایت انجام نشد.");
            return;
        }

        var assignedIds = memberRole.RoleMenuItems
            .Select(rm => rm.MenuItemId)
            .ToHashSet();

        var siteMenus = menus
            .Where(menu => menu.Area == MenuArea.Site)
            .Where(menu => !assignedIds.Contains(menu.Id))
            .ToList();

        if (siteMenus.Count == 0)
        {
            return;
        }

        var now = _dateTime.UtcNow;
        foreach (var menu in siteMenus)
        {
            memberRole.RoleMenuItems.Add(new RoleMenuItem
            {
                RoleId = memberRole.Id,
                MenuItemId = menu.Id,
                GrantedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("منوهای سایت به نقش «Member» تخصیص یافتند: {Count} مورد", siteMenus.Count);
    }

    /// <summary>
    /// تضمین دسترسی کاربران موجود به پنل سایت: هر کاربری که هیچ‌یک از نقش‌هایش مجوز
    /// Site.Access نداشته باشد، به نقش سیستمی «Member» تخصیص می‌یابد تا پس از جداسازی
    /// پنل‌ها، دسترسی قبلی‌اش به میز کار ویراستار از بین نرود.
    /// </summary>
    private async Task EnsureSiteAccessAsync(CancellationToken cancellationToken)
    {
        var memberRole = await _db.Roles
            .FirstOrDefaultAsync(r => r.Name == MemberRoleName, cancellationToken);

        if (memberRole is null)
        {
            return;
        }

        var siteAccessPermissionId = await _db.Permissions
            .Where(p => p.Key == Permissions.SiteAccess)
            .Select(p => (Guid?)p.Id)
            .SingleOrDefaultAsync(cancellationToken);

        if (siteAccessPermissionId is null)
        {
            return;
        }

        var users = await _db.Users
            .Include(u => u.UserRoles)
                .ThenInclude(ur => ur.Role)
                    .ThenInclude(r => r.RolePermissions)
            .ToListAsync(cancellationToken);

        var usersWithoutSiteAccess = users
            .Where(user => user.UserRoles.All(ur =>
                ur.Role is null ||
                ur.Role.RolePermissions.All(rp => rp.PermissionId != siteAccessPermissionId.Value)))
            .ToList();

        if (usersWithoutSiteAccess.Count == 0)
        {
            return;
        }

        var now = _dateTime.UtcNow;
        foreach (var user in usersWithoutSiteAccess)
        {
            user.UserRoles.Add(new UserRole
            {
                UserId = user.Id,
                RoleId = memberRole.Id,
                AssignedAt = now
            });
        }

        await _db.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("دسترسی پنل سایت به {Count} کاربر تخصیص یافت (نقش Member).", usersWithoutSiteAccess.Count);
    }

    private async Task SeedAdminUserAsync(CancellationToken cancellationToken)
    {
        var adminRole = await _db.Roles
            .FirstOrDefaultAsync(r => r.Name == AdminRoleName, cancellationToken);

        if (adminRole is null)
        {
            _logger.LogWarning("نقش «Admin» یافت نشد؛ ایجاد کاربر مدیر انجام نشد.");
            return;
        }

        var adminUser = await _db.Users
            .Include(u => u.UserRoles)
            .FirstOrDefaultAsync(u => u.Username == _adminSeedOptions.Username, cancellationToken);

        if (adminUser is null)
        {
            string initialPassword;
            if (string.IsNullOrWhiteSpace(_adminSeedOptions.Password))
            {
                initialPassword = GenerateInitialPassword();
                var passwordFile = WriteInitialPasswordFile(initialPassword);
                // خود رمز هرگز در لاگ نوشته نمی‌شود؛ فقط مسیر فایل یک‌بارمصرف اعلام می‌شود.
                _logger.LogWarning(
                    "رمز اولیهٔ مدیر ({Username}) در فایل یک‌بارمصرف {PasswordFile} نوشته شد؛ پس از تغییر رمز، فایل را حذف کنید.",
                    _adminSeedOptions.Username,
                    passwordFile);
            }
            else
            {
                initialPassword = _adminSeedOptions.Password;
            }

            adminUser = new User
            {
                Username = _adminSeedOptions.Username,
                Email = _adminSeedOptions.Email,
                FullName = _adminSeedOptions.FullName,
                IsActive = true,
                PasswordHash = _passwordHasher.Hash(initialPassword),
                MustChangePassword = true
            };

            adminUser.UserRoles.Add(new UserRole
            {
                UserId = adminUser.Id,
                RoleId = adminRole.Id,
                AssignedAt = _dateTime.UtcNow
            });

            _db.Users.Add(adminUser);
            await _db.SaveChangesAsync(cancellationToken);
            _logger.LogInformation("کاربر مدیر پیش‌فرض «{Username}» ایجاد شد.", _adminSeedOptions.Username);
            return;
        }

        if (adminUser.UserRoles.All(ur => ur.RoleId != adminRole.Id))
        {
            adminUser.UserRoles.Add(new UserRole
            {
                UserId = adminUser.Id,
                RoleId = adminRole.Id,
                AssignedAt = _dateTime.UtcNow
            });

            await _db.SaveChangesAsync(cancellationToken);
        }

        if (_adminSeedOptions.ResetPassword && !string.IsNullOrWhiteSpace(_adminSeedOptions.Password))
        {
            adminUser.PasswordHash = _passwordHasher.Hash(_adminSeedOptions.Password);
            adminUser.MustChangePassword = true;
            await _db.SaveChangesAsync(cancellationToken);
            _logger.LogWarning(
                "رمز عبور کاربر «{Username}» بر اساس پیکربندی بازنشانی شد؛ پس از تأیید ورود، AdminSeed__ResetPassword را غیرفعال کنید.",
                adminUser.Username);
        }
    }

    private string WriteInitialPasswordFile(string password)
    {
        const string defaultRelativePath = "App_Data/initial-admin-password.txt";
        var contentRoot = _environment?.ContentRootPath ?? Directory.GetCurrentDirectory();
        var configured = _adminSeedOptions.InitialPasswordFile;
        var relative = string.IsNullOrWhiteSpace(configured) ? defaultRelativePath : configured;
        var path = Path.GetFullPath(Path.IsPathRooted(relative) ? relative : Path.Combine(contentRoot, relative));
        var directory = Path.GetDirectoryName(path);
        if (!string.IsNullOrWhiteSpace(directory))
        {
            Directory.CreateDirectory(directory);
        }

        File.WriteAllText(path, password + Environment.NewLine);
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(path, UnixFileMode.UserRead | UnixFileMode.UserWrite);
        }

        return path;
    }

    private static string GenerateInitialPassword()
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%*-_";
        return new string(Enumerable.Range(0, 20)
            .Select(_ => alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)])
            .ToArray());
    }
}
