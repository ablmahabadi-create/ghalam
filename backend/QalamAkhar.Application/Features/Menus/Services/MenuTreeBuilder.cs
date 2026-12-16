using QalamAkhar.Application.Features.Menus.DTOs;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Application.Features.Menus.Services;

/// <summary>
/// ساخت درخت منو از فهرست آیتم‌های منو و استخراج منوهای مجاز یک کاربر.
/// منوهای ناحیهٔ سایت و پنل مدیریت همیشه جداگانه ساخته می‌شوند و هرگز ترکیب نمی‌گردند.
/// </summary>
public static class MenuTreeBuilder
{
    /// <summary>ساخت درخت مرتب منوها از فهرست مسطح (با محافظت در برابر چرخه).</summary>
    public static IReadOnlyList<MenuNodeDto> Build(IEnumerable<MenuItem> menus)
    {
        var items = menus.ToList();
        var childrenByParent = items
            .GroupBy(m => m.ParentId ?? Guid.Empty)
            .ToDictionary(
                group => group.Key,
                group => group
                    .OrderBy(m => m.SortOrder)
                    .ThenBy(m => m.Title, StringComparer.Ordinal)
                    .ToList());

        List<MenuNodeDto> BuildLevel(Guid parentId, HashSet<Guid> path)
        {
            if (!childrenByParent.TryGetValue(parentId, out var children))
            {
                return [];
            }

            var result = new List<MenuNodeDto>(children.Count);
            foreach (var menu in children)
            {
                if (!path.Add(menu.Id))
                {
                    continue;
                }

                result.Add(new MenuNodeDto(
                    menu.Id,
                    menu.Title,
                    menu.Path,
                    menu.Icon,
                    menu.SortOrder,
                    menu.Area,
                    BuildLevel(menu.Id, path)));

                path.Remove(menu.Id);
            }

            return result;
        }

        return BuildLevel(Guid.Empty, []);
    }

    /// <summary>
    /// منوهای مجاز یک کاربر در ناحیهٔ مشخص (سایت یا پنل مدیریت) بر اساس نقش‌های بارگذاری‌شدهٔ او.
    /// </summary>
    public static IReadOnlyList<MenuNodeDto> Resolve(User user, MenuArea area) =>
        Resolve(user.UserRoles
            .Select(ur => ur.Role)
            .Where(role => role is not null), area);

    /// <summary>
    /// منوهای مجاز ناحیهٔ داده‌شده: منوهای فعالِ تخصیص‌یافته به نقش‌ها که مجوز لازم آن‌ها نیز در دسترس باشد.
    /// </summary>
    public static IReadOnlyList<MenuNodeDto> Resolve(IEnumerable<Role> roles, MenuArea area)
    {
        var roleList = roles.ToList();

        var permissions = roleList
            .SelectMany(role => role.RolePermissions)
            .Select(rp => rp.Permission.Key)
            .ToHashSet(StringComparer.Ordinal);

        var allowed = roleList
            .SelectMany(role => role.RoleMenuItems)
            .Select(rm => rm.MenuItem)
            .Where(menu => menu.Area == area)
            .Where(menu => menu.IsActive)
            .Where(menu => string.IsNullOrWhiteSpace(menu.RequiredPermission) ||
                           permissions.Contains(menu.RequiredPermission))
            .GroupBy(menu => menu.Id)
            .Select(group => group.First());

        return Build(allowed);
    }
}
