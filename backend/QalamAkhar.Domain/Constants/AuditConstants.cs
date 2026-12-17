namespace QalamAkhar.Domain.Constants;

/// <summary>نتیجه‌های مجاز رویداد حسابرسی (به صورت رشته ذخیره می‌شوند).</summary>
public static class AuditOutcomes
{
    public const string Success = "Success";
    public const string Denied = "Denied";
    public const string Failed = "Failed";
}

/// <summary>نام‌های پایدار عملیات حسابرسی.</summary>
public static class AuditOperations
{
    public const string RoleCreate = "Role.Create";
    public const string RoleUpdate = "Role.Update";
    public const string RoleDelete = "Role.Delete";
    public const string RolePermissionsReplace = "Role.PermissionsReplace";
    public const string UserCreate = "User.Create";
    public const string UserUpdate = "User.Update";
    public const string UserStatusChange = "User.StatusChange";
    public const string UserRoleAssign = "User.RoleAssign";
    public const string AccessDenied = "Access.Denied";
    public const string AuthLogin = "Auth.Login";
    public const string AuthPasswordChange = "Auth.PasswordChange";
    public const string AuditExport = "Audit.Export";
}
