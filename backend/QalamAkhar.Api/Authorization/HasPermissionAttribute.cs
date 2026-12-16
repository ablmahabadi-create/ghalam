using Microsoft.AspNetCore.Authorization;

namespace QalamAkhar.Api.Authorization;

/// <summary>
/// محدودکردن دسترسی به نقطه پایانی بر اساس کلید مجوز پویا (RBAC).
/// نمونه: [HasPermission(Permissions.UsersManage)]
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = true)]
public sealed class HasPermissionAttribute : AuthorizeAttribute
{
    /// <summary>کلید مجوز موردنیاز.</summary>
    public string Permission { get; }

    /// <summary>ساخت ویژگی مجوزدهی با کلید مجوز.</summary>
    public HasPermissionAttribute(string permission)
        : base($"{PermissionPolicyProvider.Prefix}{permission}")
    {
        Permission = permission;
    }
}
