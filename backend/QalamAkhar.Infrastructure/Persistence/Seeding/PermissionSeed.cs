using QalamAkhar.Domain.Constants;

namespace QalamAkhar.Infrastructure.Persistence.Seeding;

/// <summary>
/// داده اولیه مجوزهای سامانه؛ پس از هر اجرا فقط موارد جاافتاده افزوده می‌شوند.
/// </summary>
public static class PermissionSeed
{
    /// <summary>فهرست مجوزهای پایه سامانه (کلید، گروه، توضیح).</summary>
    public static readonly (string Key, string Group, string Description)[] All =
    {
        (Permissions.SiteAccess, Permissions.Groups.Content, "دسترسی به پنل سایت (ویراستار)"),
        (Permissions.DesksView, Permissions.Groups.Content, "مشاهده میز کار"),
        (Permissions.LibraryView, Permissions.Groups.Content, "مشاهده کتابخانه"),
        (Permissions.ReviewView, Permissions.Groups.Content, "مشاهده بازبینی"),
        (Permissions.RulesManage, Permissions.Groups.Content, "مدیریت قوانین"),
        (Permissions.UsersManage, Permissions.Groups.Administration, "مدیریت کاربران"),
        (Permissions.RolesManage, Permissions.Groups.Administration, "مدیریت نقش‌ها و مجوزها"),
        (Permissions.MenusManage, Permissions.Groups.Administration, "مدیریت منوهای ناوبری"),
        (Permissions.AdminAccess, Permissions.Groups.Administration, "دسترسی به پنل مدیریت")
    };
}
