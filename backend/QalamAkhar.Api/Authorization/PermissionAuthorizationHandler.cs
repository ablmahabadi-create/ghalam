using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Api.Authorization;

/// <summary>
/// A token's permission claim is necessary but not sufficient: the permission
/// must still be assigned to the active account at request time.
/// </summary>
public sealed class PermissionAuthorizationHandler(IApplicationDbContext db) : AuthorizationHandler<PermissionRequirement>
{
    /// <inheritdoc />
    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (context.User.Identity?.IsAuthenticated != true ||
            !context.User.HasClaim(claim => claim.Type == "permission" && claim.Value == requirement.Permission) ||
            !Guid.TryParse(context.User.FindFirst("sub")?.Value, out var userId))
            return;

        var allowed = await db.Users.AsNoTracking().AnyAsync(user => user.Id == userId && user.IsActive &&
            user.UserRoles.Any(link => link.Role.RolePermissions.Any(permission => permission.Permission.Key == requirement.Permission)));
        if (allowed) context.Succeed(requirement);
    }
}
