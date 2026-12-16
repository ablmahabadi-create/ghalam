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
        (Permissions.AdminAccess, Permissions.Groups.Administration, "دسترسی به پنل مدیریت"),
        (Permissions.AdminStatsView, Permissions.Groups.Administration, "مشاهده آمار داشبورد مدیریت"),
        (Permissions.BooksMetadataView, Permissions.Groups.Books, "مشاهده فراداده کتاب‌های دیگران"),
        (Permissions.BooksContentView, Permissions.Groups.Books, "مشاهده متن و نسخه‌های کتاب دیگران"),
        (Permissions.BooksContentManage, Permissions.Groups.Books, "ویرایش و بازیابی نسخه‌های کتاب دیگران"),
        (Permissions.BooksFilesDownload, Permissions.Groups.Books, "دانلود فایل اصلی و خروجی کتاب دیگران"),
        (Permissions.BooksTrashManage, Permissions.Groups.Books, "مدیریت سطل زباله کتاب"),
        (Permissions.BooksProcessingManage, Permissions.Groups.Books, "تلاش مجدد پردازش کتاب"),
        (Permissions.BooksHealthView, Permissions.Groups.Books, "مشاهده گزارش سلامت کتاب‌ها"),
        (Permissions.SettingsView, Permissions.Groups.Administration, "مشاهده تنظیمات سامانه"),
        (Permissions.SettingsManage, Permissions.Groups.Administration, "تغییر تنظیمات سامانه"),
        (Permissions.AuditView, Permissions.Groups.Administration, "مشاهده لاگ حسابرسی"),
        (Permissions.AuditExport, Permissions.Groups.Administration, "دریافت خروجی لاگ حسابرسی"),
        (Permissions.SystemHealthView, Permissions.Groups.Administration, "مشاهده سلامت سرویس"),
        (Permissions.ReportsView, Permissions.Groups.Administration, "مشاهده گزارش‌های مدیریتی"),
        (Permissions.ReportsExport, Permissions.Groups.Administration, "دریافت خروجی گزارش‌های مدیریتی")
    };
}
