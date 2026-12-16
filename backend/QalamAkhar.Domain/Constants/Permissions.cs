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

    /// <summary>گروه‌های دسترسی سامانه.</summary>
    public static class Groups
    {
        public const string Content = "Content";
        public const string Administration = "Administration";
    }
}
