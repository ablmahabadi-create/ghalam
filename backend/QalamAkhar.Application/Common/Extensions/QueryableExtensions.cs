using Microsoft.EntityFrameworkCore;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Common.Extensions;

/// <summary>
/// افزونه‌های مشترک کوئری‌ها برای بارگذاری گراف هویتی کاربر (نقش‌ها و مجوزها).
/// </summary>
public static class QueryableExtensions
{
    /// <summary>
    /// بارگذاری کامل نقش‌ها، مجوزها و منوهای مرتبط با کاربر در یک کوئری.
    /// </summary>
    public static IQueryable<User> IncludeIdentityGraph(this IQueryable<User> query) => query
        .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
                .ThenInclude(r => r.RolePermissions)
                    .ThenInclude(rp => rp.Permission)
        .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
                .ThenInclude(r => r.RoleMenuItems)
                    .ThenInclude(rm => rm.MenuItem);
}
