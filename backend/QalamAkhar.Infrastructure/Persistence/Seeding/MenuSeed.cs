using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// داده اولیه منوهای ناوبری سامانه؛ پس از هر اجرا فقط موارد جاافتاده (بر اساس مسیر) افزوده می‌شوند.
/// منوهای پنل سایت و پنل مدیریت دو ناحیهٔ جدا هستند و نباید با هم ترکیب شوند.
/// ترتیب آرایه مهم است: والد پیش از فرزند قرار می‌گیرد.
/// </summary>
public static class MenuSeed
{
    /// <summary>فهرست منوهای پیش‌فرض (عنوان، مسیر، آیکون، ترتیب، مسیر والد، مجوز لازم، ناحیه).</summary>
    public static readonly (string Title, string Path, string? Icon, int SortOrder, string? ParentPath, string? RequiredPermission, MenuArea Area)[] All =
    {
        // ناحیهٔ سایت — میز کار ویراستار
        ("اسناد من", "/docs", "FileText", 1, null, Permissions.SiteAccess, MenuArea.Site),
        ("سطل زباله", "/docs/trash", "Trash2", 3, null, Permissions.SiteAccess, MenuArea.Site),

        // ناحیهٔ پنل مدیریت
        ("داشبورد مدیریت", "/admin", "ShieldCheck", 1, null, Permissions.AdminAccess, MenuArea.Admin),
        ("کاربران", "/admin/users", "Users", 1, "/admin", Permissions.UsersManage, MenuArea.Admin),
        ("نقش‌ها و مجوزها", "/admin/roles", "Shield", 2, "/admin", Permissions.RolesManage, MenuArea.Admin),
        ("مجوزها", "/admin/permissions", "KeyRound", 3, "/admin", Permissions.RolesManage, MenuArea.Admin),
        ("حساب کاربری", "/admin/account", "CircleUser", 4, "/admin", null, MenuArea.Admin)
    };
}
