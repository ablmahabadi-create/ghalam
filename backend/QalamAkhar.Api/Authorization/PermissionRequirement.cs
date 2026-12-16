using Microsoft.AspNetCore.Authorization;

namespace QalamAkhar.Api.Authorization;

/// <summary>
/// نیازمندی مجوزدهی: کاربر باید کلید مجوز مشخص‌شده را در توکن خود داشته باشد.
/// </summary>
public sealed class PermissionRequirement : IAuthorizationRequirement
{
    /// <summary>کلید مجوز موردنیاز (مانند Users.Manage).</summary>
    public string Permission { get; }

    /// <summary>ساخت نیازمندی مجوز.</summary>
    public PermissionRequirement(string permission)
    {
        Permission = permission;
    }
}
