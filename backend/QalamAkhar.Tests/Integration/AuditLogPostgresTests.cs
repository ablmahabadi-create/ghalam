using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Npgsql;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Admin.Validators;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Application.Common.Extensions;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Integration;

/// <summary>
/// آزمون اتمیک‌بودن ثبت رویداد روی PostgreSQL واقعی:
/// اگر درج رویداد موفق شکست بخورد، تغییر داده هم باید برگردد (fail-closed).
/// در نبود رشته اتصال، نامعلوم می‌شود.
/// </summary>
[TestClass]
public sealed class AuditLogPostgresTests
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
            new Actor(actorId),
            new AuditLogService(db, new Actor(actorId), new DateTimeService()));

    [TestMethod]
    public async Task AuditInsertFailure_RollsBackUserStatusChange()
    {
        var connection = Connection;
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("ConnectionStrings__Default is not set; PostgreSQL audit test skipped.");
            return;
        }

        var suffix = Guid.NewGuid().ToString("N");
        var adminBuilder = new NpgsqlConnectionStringBuilder(connection) { Database = "postgres", Pooling = false };
        var testBuilder = new NpgsqlConnectionStringBuilder(connection) { Database = "qalam_admin_audit_" + suffix[..10], Pooling = false };
        var testConnection = testBuilder.ConnectionString;

        await using (var adminConn = new NpgsqlConnection(adminBuilder.ConnectionString))
        {
            await adminConn.OpenAsync();
            await using var create = new NpgsqlCommand($"CREATE DATABASE \"{testBuilder.Database}\"", adminConn);
            await create.ExecuteNonQueryAsync();
        }

        Guid actorId, targetId;
        try
        {
            await using (var setup = CreateContext(testConnection))
            {
                await setup.Database.MigrateAsync();

                var adminAccess = new Permission { Key = Permissions.AdminAccess, Group = Permissions.Groups.Administration, Description = "Admin" };
                var usersManage = new Permission { Key = Permissions.UsersManage, Group = Permissions.Groups.Administration, Description = "Users" };
                setup.Permissions.AddRange(adminAccess, usersManage);

                var role = new Role { Name = "AuditAdmin-" + suffix, IsSystemRole = false };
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
                        PasswordHash = new PasswordHasher().Hash("Passw0rd!1")
                    };
                    user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id, AssignedAt = DateTime.UtcNow });
                    setup.Users.Add(user);
                    return user;
                }

                var actor = MakeUser("actor");
                var target = MakeUser("target");
                await setup.SaveChangesAsync();
                actorId = actor.Id;
                targetId = target.Id;
            }

            await using (var drop = CreateContext(testConnection))
            {
                await drop.Database.ExecuteSqlRawAsync("DROP TABLE \"AuditLogs\"");
            }

            await using (var db = CreateContext(testConnection))
            {
                var service = CreateService(db, actorId);
                await Assert.ThrowsExceptionAsync<DbUpdateException>(
                    () => service.UpdateUserStatusAsync(targetId, new(false)));
            }

            await using var verify = CreateContext(testConnection);
            var reloadedTarget = await verify.Users.AsNoTracking().SingleAsync(u => u.Id == targetId);
            Assert.IsTrue(reloadedTarget.IsActive, "The status change must roll back when the audit event cannot be written.");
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
