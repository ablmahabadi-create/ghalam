namespace QalamAkhar.Domain.Constants;

/// <summary>
/// کلیدهای دسترسی (Permission) سامانه.
/// این کلیدها در پایگاه داده نگهداری می‌شوند و نقش‌ها به‌صورت پویا به آن‌ها متصل می‌گردند.
/// </summary>
public static class Permissions
{
    public const string SiteAccess = "Site.Access";
    public const string DesksView = "Desks.View";
    public const string LibraryView = "Library.View";
    public const string ReviewView = "Review.View";
    public const string RulesManage = "Rules.Manage";
    public const string UsersManage = "Users.Manage";
    public const string RolesManage = "Roles.Manage";
    public const string MenusManage = "Menus.Manage";
    public const string AdminAccess = "Admin.Access";

    // مجوزهای هدف ADM-030/031 — تفکیک خواندن/تغییر و دامنهٔ کتاب از نقش کلی.
    public const string AdminStatsView = "Admin.Stats.View";
    public const string BooksMetadataView = "Books.Metadata.View";
    public const string BooksContentView = "Books.Content.View";
    public const string BooksContentManage = "Books.Content.Manage";
    public const string BooksFilesDownload = "Books.Files.Download";
    public const string BooksTrashManage = "Books.Trash.Manage";
    public const string BooksProcessingManage = "Books.Processing.Manage";
    public const string BooksHealthView = "Books.Health.View";
    public const string SettingsView = "Settings.View";
    public const string SettingsManage = "Settings.Manage";
    public const string AuditView = "Audit.View";
    public const string AuditExport = "Audit.Export";
    public const string SystemHealthView = "SystemHealth.View";
    public const string ReportsView = "Reports.View";
    public const string ReportsExport = "Reports.Export";

    /// <summary>گروه‌های دسترسی سامانه.</summary>
    public static class Groups
    {
        public const string Content = "Content";
        public const string Administration = "Administration";
        public const string Books = "Books";
    }
}
