using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Npgsql;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Admin.Validators;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Integration;

/// <summary>
/// آزمون هم‌زمانی واقعی PostgreSQL برای محافظت از آخرین مدیر مؤثر:
/// دو درخواست هم‌زمان که هر کدام دیگری را غیرفعال می‌کند؛ قفل advisory باید
/// مانع صفرشدن مدیران مؤثر شود. در نبود رشته اتصال، نامعلوم می‌شود.
/// </summary>
[TestClass]
public sealed class AdminLastAdminPostgresTests
{
    private static string? Connection => Environment.GetEnvironmentVariable("ConnectionStrings__Default");

    private sealed class Actor(Guid id) : ICurrentUserService
    {
        public Guid? UserId { get; } = id;
    }

    private static AppDbContext CreateContext(string connection) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connection).Options);

    private static AdminService CreateService(AppDbContext db, Guid actorId) =>
        new(
            db,
            new PasswordHasher(),
            new DateTimeService(),
            new CreateRoleRequestValidator(),
            new UpdateRoleRequestValidator(),
            new ReplaceRolePermissionsRequestValidator(),
            new CreateUserRequestValidator(),
            new UpdateUserRequestValidator(),
            new ReplaceUserRolesRequestValidator(),
            new Actor(actorId));

    [TestMethod]
    public async Task TwoConcurrentAdmins_DisablingEachOther_KeepsOneEffectiveAdmin()
    {
        var connection = Connection;
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("ConnectionStrings__Default is not set; PostgreSQL concurrency test skipped.");
            return;
        }

        var suffix = Guid.NewGuid().ToString("N");
        var baseConnection = connection;
        var adminBuilder = new NpgsqlConnectionStringBuilder(connection) { Database = "postgres", Pooling = false };
        var testBuilder = new NpgsqlConnectionStringBuilder(connection) { Database = "qalam_admin_conc_" + suffix[..12], Pooling = false };
        var testConnection = testBuilder.ConnectionString;

        await using (var adminConn = new NpgsqlConnection(adminBuilder.ConnectionString))
        {
            await adminConn.OpenAsync();
            await using var create = new NpgsqlCommand($"CREATE DATABASE \"{testBuilder.Database}\"", adminConn);
            await create.ExecuteNonQueryAsync();
        }

        Guid firstId, secondId;
        try
        {
            await using (var setup = CreateContext(testConnection))
            {
                await setup.Database.MigrateAsync();

                async Task<Permission> EnsurePermissionAsync(string key, string group)
                {
                    var existing = await setup.Permissions.SingleOrDefaultAsync(p => p.Key == key);
                    if (existing is not null)
                    {
                        return existing;
                    }

                    var created = new Permission { Key = key, Group = group, Description = key };
                    setup.Permissions.Add(created);
                    return created;
                }

                var adminAccess = await EnsurePermissionAsync(Permissions.AdminAccess, Permissions.Groups.Administration);
                var usersManage = await EnsurePermissionAsync(Permissions.UsersManage, Permissions.Groups.Administration);

                var role = new Role { Name = "ConcurrentAdmin-" + suffix, IsSystemRole = false };
                role.RolePermissions.Add(new RolePermission { RoleId = role.Id, PermissionId = adminAccess.Id, GrantedAt = DateTime.UtcNow });
                role.RolePermissions.Add(new RolePermission { RoleId = role.Id, PermissionId = usersManage.Id, GrantedAt = DateTime.UtcNow });
                setup.Roles.Add(role);

                User MakeUser(string name)
                {
                    var user = new User
                    {
                        Username = name + "-" + suffix,
                        Email = name + "-" + suffix + "@test.local",
                        FullName = name,
                        IsActive = true,
                        PasswordHash = new PasswordHasher().Hash("Passw0rd!")
                    };
                    user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, AssignedAt = DateTime.UtcNow });
                    setup.Users.Add(user);
                    return user;
                }

                var first = MakeUser("admin-a");
                var second = MakeUser("admin-b");
                await setup.SaveChangesAsync();
                firstId = first.Id;
                secondId = second.Id;
            }

            async Task<string> TryDisableAsync(Guid actorId, Guid targetId)
            {
                await using var db = CreateContext(testConnection);
                var service = CreateService(db, actorId);
                try
                {
                    await service.UpdateUserStatusAsync(targetId, new(false));
                    return "ok";
                }
                catch (ValidationException)
                {
                    return "blocked";
                }
            }

            var results = await Task.WhenAll(
                TryDisableAsync(firstId, secondId),
                TryDisableAsync(secondId, firstId));

        CollectionAssert.AreEquivalent(new[] { "ok", "blocked" }, results.ToList());

            await using var verify = CreateContext(testConnection);
        var activeEffectiveAdmins = await verify.Users
            .AsNoTracking()
            .Where(u => (u.Id == firstId || u.Id == secondId) && u.IsActive)
            .Select(u => new
            {
                IsEffective = u.UserRoles.Any(ur =>
                    ur.Role.RolePermissions.Any(rp => rp.Permission.Key == Permissions.AdminAccess)
                    && ur.Role.RolePermissions.Any(rp => rp.Permission.Key == Permissions.UsersManage))
            })
            .CountAsync(x => x.IsEffective);

            Assert.AreEqual(1, activeEffectiveAdmins, "Exactly one effective admin must stay active.");
        }
        finally
        {
            NpgsqlConnection.ClearAllPools();
            await using var adminConn = new NpgsqlConnection(adminBuilder.ConnectionString);
            await adminConn.OpenAsync();
            await using (var terminate = new NpgsqlCommand(
                $"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '{testBuilder.Database}' AND pid <> pg_backend_pid()", adminConn))
            {
                await terminate.ExecuteNonQueryAsync();
            }
            await using var drop = new NpgsqlCommand($"DROP DATABASE IF EXISTS \"{testBuilder.Database}\"", adminConn);
            await drop.ExecuteNonQueryAsync();
        }
    }
}
