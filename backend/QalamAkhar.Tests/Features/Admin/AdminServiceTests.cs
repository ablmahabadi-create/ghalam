using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Admin.Services;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Application.Features.Admin.Validators;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Features.Admin;

/// <summary>
/// آزمون‌های سرویس مدیریت: نقش‌ها، مجوزها و کاربران.
/// </summary>
[TestClass]
public sealed class AdminServiceTests
{
    private const string Password = "Passw0rd!";

    private sealed class TestCurrentUser(Guid? userId) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
    }

    private sealed class TestRequestContext : IRequestContext
    {
        public string? CorrelationId => "test-correlation";
    }

    private static AdminService CreateService(AppDbContext db, Guid? actorId = null, bool withAudit = false)
    {
        var currentUser = actorId is null ? null : new TestCurrentUser(actorId);
        var audit = withAudit
            ? new AuditLogService(db, currentUser ?? new TestCurrentUser(null), new DateTimeService(), new TestRequestContext())
            : null;
        return new AdminService(
            db,
            new PasswordHasher(),
            new DateTimeService(),
            new CreateRoleRequestValidator(),
            new UpdateRoleRequestValidator(),
            new ReplaceRolePermissionsRequestValidator(),
            new CreateUserRequestValidator(),
            new UpdateUserRequestValidator(),
            new ReplaceUserRolesRequestValidator(),
            currentUser,
            audit);
    }

    private static AppDbContext CreateSeededDb()
    {
        var db = TestDb.Create();
        var desksView = TestDb.AddPermission(db, Permissions.DesksView);
        var libraryView = TestDb.AddPermission(db, Permissions.LibraryView);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        TestDb.AddRole(db, "Editor", isSystemRole: false, desksView, libraryView);
        TestDb.AddRole(db, "Admin", isSystemRole: true, desksView, libraryView, usersManage);
        TestDb.AddUser(db, "mahdi", Password, isActive: true);
        db.SaveChanges();
        return db;
    }

    [TestMethod]
    public async Task GetPermissions_ShouldReturnAllPermissionsGrouped()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var permissions = await service.GetPermissionsAsync();

        Assert.AreEqual(3, permissions.Count);
        Assert.AreEqual(Permissions.UsersManage, permissions.First(p => p.Key == Permissions.UsersManage).Key);
        Assert.AreEqual(Permissions.DesksView, permissions.First(p => p.Key == Permissions.DesksView).Key);
    }

    [TestMethod]
    public async Task GetRoles_ShouldReturnRolesWithPermissions()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var roles = await service.GetRolesAsync();

        var editor = roles.Single(r => r.Name == "Editor");
        Assert.IsFalse(editor.IsSystemRole);
        Assert.IsTrue(editor.Permissions.Contains(Permissions.DesksView));
        Assert.IsTrue(editor.Permissions.Contains(Permissions.LibraryView));
        Assert.IsFalse(editor.Permissions.Contains(Permissions.UsersManage));
    }

    [TestMethod]
    public async Task CreateRole_WithValidRequest_ShouldAddRole()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var created = await service.CreateRoleAsync(new("Writer", "نویسنده محتوا"));

        Assert.AreEqual("Writer", created.Name);
        Assert.IsFalse(created.IsSystemRole);
        Assert.AreEqual(3, await db.Roles.CountAsync());
    }

    [TestMethod]
    public async Task CreateRole_WithDuplicateName_ShouldThrowConflict()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ConflictException>(
            () => service.CreateRoleAsync(new("editor", null)));
    }

    [TestMethod]
    public async Task UpdateRole_WithSystemRoleNameChange_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var adminRole = await db.Roles.SingleAsync(r => r.IsSystemRole);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateRoleAsync(adminRole.Id, new("SuperAdmin", null)));
    }

    [TestMethod]
    public async Task UpdateRole_WithValidRequest_ShouldUpdateName()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var editorRole = await db.Roles.SingleAsync(r => r.Name == "Editor");

        var updated = await service.UpdateRoleAsync(editorRole.Id, new("SeniorEditor", "توضیح جدید"));

        Assert.AreEqual("SeniorEditor", updated.Name);
        Assert.AreEqual("توضیح جدید", updated.Description);
    }

    [TestMethod]
    public async Task DeleteRole_WithSystemRole_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var adminRole = await db.Roles.SingleAsync(r => r.IsSystemRole);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.DeleteRoleAsync(adminRole.Id));
    }

    [TestMethod]
    public async Task DeleteRole_WithNonSystemRole_ShouldRemoveRole()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var editorRole = await db.Roles.SingleAsync(r => r.Name == "Editor");

        await service.DeleteRoleAsync(editorRole.Id);

        Assert.AreEqual(1, await db.Roles.CountAsync());
        Assert.AreEqual(0, await db.RolePermissions.CountAsync(rp => rp.RoleId == editorRole.Id));
    }

    [TestMethod]
    public async Task ReplaceRolePermissions_ShouldReplacePermissionSet()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var editorRole = await db.Roles.SingleAsync(r => r.Name == "Editor");
        var usersManage = await db.Permissions.SingleAsync(p => p.Key == Permissions.UsersManage);

        var updated = await service.ReplaceRolePermissionsAsync(
            editorRole.Id,
            new([usersManage.Id]));

        Assert.AreEqual(1, updated.Permissions.Count);
        Assert.IsTrue(updated.Permissions.Contains(Permissions.UsersManage));
        Assert.IsFalse(updated.Permissions.Contains(Permissions.DesksView));
    }

    [TestMethod]
    public async Task ReplaceRolePermissions_WithFreshContext_ShouldReturnPermissionKeys()
    {
        // بازتولید رفتار محیط تولید: زمینهٔ تازه هیچ موجودیتی را ردیابی نمی‌کند،
        // پس ناوبری «Permission» روی RolePermission های تازه‌افزوده پر نمی‌شود
        // و نگاشت مستقیمِ نقش پیش از بارگذاری دوباره، NullReferenceException می‌داد.
        var dbName = Guid.NewGuid().ToString();

        var seedOptions = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: dbName)
            .Options;
        using (var seedDb = new AppDbContext(seedOptions))
        {
            var desksView = TestDb.AddPermission(seedDb, Permissions.DesksView);
            var usersManage = TestDb.AddPermission(seedDb, Permissions.UsersManage);
            TestDb.AddRole(seedDb, "Editor", isSystemRole: false, desksView);
            seedDb.SaveChanges();
        }

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(databaseName: dbName)
            .Options;
        using var db = new AppDbContext(options);
        var service = CreateService(db);

        var usersManageId = await db.Permissions
            .Where(p => p.Key == Permissions.UsersManage)
            .Select(p => p.Id)
            .SingleAsync();
        var editorRoleId = await db.Roles
            .Where(r => r.Name == "Editor")
            .Select(r => r.Id)
            .SingleAsync();

        var updated = await service.ReplaceRolePermissionsAsync(
            editorRoleId,
            new([usersManageId]));

        CollectionAssert.AreEquivalent(
            new[] { Permissions.UsersManage },
            updated.Permissions.ToList());
    }

    [TestMethod]
    public async Task ReplaceRolePermissions_WithSystemRole_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var adminRole = await db.Roles.SingleAsync(r => r.IsSystemRole);
        var desksView = await db.Permissions.SingleAsync(p => p.Key == Permissions.DesksView);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceRolePermissionsAsync(adminRole.Id, new([desksView.Id])));
    }

    [TestMethod]
    public async Task ReplaceRolePermissions_WithUnknownPermission_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var editorRole = await db.Roles.SingleAsync(r => r.Name == "Editor");

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceRolePermissionsAsync(editorRole.Id, new([Guid.NewGuid()])));
    }

    [TestMethod]
    public async Task CreateUser_WithRoles_ShouldHashPasswordAndAssignRoles()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var editorRole = await db.Roles.SingleAsync(r => r.Name == "Editor");

        var created = await service.CreateUserAsync(new(
            "sara",
            "sara@test.local",
            Password,
            "سارا تست",
            [editorRole.Id]));

        Assert.AreEqual("sara", created.Username);
        Assert.IsTrue(created.IsActive);
        CollectionAssert.Contains(created.Roles.ToList(), "Editor");
        CollectionAssert.Contains(created.Permissions.ToList(), Permissions.DesksView);

        var dbUser = await db.Users.SingleAsync(u => u.Username == "sara");
        Assert.AreNotEqual(Password, dbUser.PasswordHash);
        Assert.IsTrue(new PasswordHasher().Verify(dbUser.PasswordHash, Password));
    }

    [TestMethod]
    public async Task CreateUser_WithoutRoles_ShouldHaveEmptyRoles()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var created = await service.CreateUserAsync(new(
            "bare",
            "bare@test.local",
            Password,
            "کاربر بدون نقش",
            null));

        Assert.AreEqual(0, created.Roles.Count);
        Assert.AreEqual(0, created.Permissions.Count);
    }

    [TestMethod]
    public async Task CreateUser_WithoutRoles_WhenMemberRoleExists_ShouldAssignSiteAccess()
    {
        // کاربر بدون نقشِ مشخص، عضو پیش‌فرض پنل سایت می‌شود (نقش سیستمی Member).
        var db = CreateSeededDb();
        var siteAccess = TestDb.AddPermission(db, Permissions.SiteAccess);
        TestDb.AddRole(db, "Member", isSystemRole: true, siteAccess);
        db.SaveChanges();
        var service = CreateService(db);

        var created = await service.CreateUserAsync(new(
            "nadir",
            "nadir@test.local",
            Password,
            "کاربر عادی سایت",
            null));

        CollectionAssert.Contains(created.Roles.ToList(), "Member");
        CollectionAssert.Contains(created.Permissions.ToList(), Permissions.SiteAccess);
        Assert.IsFalse(created.Permissions.Contains(Permissions.UsersManage));
        Assert.AreEqual(0, created.AdminMenus.Count);
    }

    [TestMethod]
    public async Task CreateUser_WithDuplicateUsername_ShouldThrowConflict()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ConflictException>(
            () => service.CreateUserAsync(new("mahdi", "other@test.local", Password, "تکراری", null)));
    }

    [TestMethod]
    public async Task CreateUser_WithDuplicateEmail_ShouldThrowConflict()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ConflictException>(
            () => service.CreateUserAsync(new("other", "mahdi@test.local", Password, "تکراری", null)));
    }

    [TestMethod]
    public async Task CreateUser_WithWeakPassword_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.CreateUserAsync(new("weak", "weak@test.local", "weakpass", "ضعیف", null)));
    }

    [TestMethod]
    public async Task UpdateUserStatus_ShouldToggleIsActive()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var user = await db.Users.SingleAsync(u => u.Username == "mahdi");

        var updated = await service.UpdateUserStatusAsync(user.Id, new(false));

        Assert.IsFalse(updated.IsActive);

        var refreshed = await service.UpdateUserStatusAsync(user.Id, new(true));
        Assert.IsTrue(refreshed.IsActive);
    }

    [TestMethod]
    public async Task ReplaceUserRoles_ShouldReplaceRoleSet()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var user = await db.Users.SingleAsync(u => u.Username == "mahdi");
        var adminRole = await db.Roles.SingleAsync(r => r.Name == "Admin");
        var editorRole = await db.Roles.SingleAsync(r => r.Name == "Editor");
        await service.ReplaceUserRolesAsync(user.Id, new([editorRole.Id]));

        var updated = await service.ReplaceUserRolesAsync(user.Id, new([adminRole.Id]));

        CollectionAssert.Contains(updated.Roles.ToList(), "Admin");
        CollectionAssert.Contains(updated.Permissions.ToList(), Permissions.UsersManage);
        Assert.IsFalse(updated.Roles.Contains("Editor"));
    }

    [TestMethod]
    public async Task GetUsers_ShouldReturnSeededUsers()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);

        var users = await service.GetUsersAsync();

        Assert.IsTrue(users.Count >= 1);
        Assert.IsTrue(users.Any(u => u.Username == "mahdi"));
    }

    [TestMethod]
    public async Task ReplaceUserRoles_WithUnknownRole_ShouldThrowValidation()
    {
        var db = CreateSeededDb();
        var service = CreateService(db);
        var user = await db.Users.SingleAsync(u => u.Username == "mahdi");

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceUserRolesAsync(user.Id, new([Guid.NewGuid()])));
    }

    [TestMethod]
    public async Task ReplaceUserRoles_SelfChange_ShouldThrowForbidden()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var editorRole = TestDb.AddRole(db, "Editor", isSystemRole: false);
        var actor = TestDb.AddUser(db, "actor", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db, actor.Id);

        await Assert.ThrowsExceptionAsync<ForbiddenAccessException>(
            () => service.ReplaceUserRolesAsync(actor.Id, new([editorRole.Id])));
    }

    [TestMethod]
    public async Task UpdateUserStatus_DisableSelf_ShouldThrowForbidden()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var actor = TestDb.AddUser(db, "actor", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db, actor.Id);

        await Assert.ThrowsExceptionAsync<ForbiddenAccessException>(
            () => service.UpdateUserStatusAsync(actor.Id, new(false)));
    }

    [TestMethod]
    public async Task ReplaceUserRoles_GrantPermissionActorLacks_ShouldThrowForbidden()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var managerRole = TestDb.AddRole(db, "Manager", isSystemRole: false, usersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: false, adminAccess, usersManage);
        var actor = TestDb.AddUser(db, "manager", Password, isActive: true, managerRole);
        var target = TestDb.AddUser(db, "target", Password, isActive: true);
        db.SaveChanges();
        var service = CreateService(db, actor.Id);

        await Assert.ThrowsExceptionAsync<ForbiddenAccessException>(
            () => service.ReplaceUserRolesAsync(target.Id, new([adminRole.Id])));
    }

    [TestMethod]
    public async Task ReplaceRolePermissions_GrantPermissionActorLacks_ShouldThrowForbidden()
    {
        var db = TestDb.Create();
        var rolesManage = TestDb.AddPermission(db, Permissions.RolesManage);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var actorRole = TestDb.AddRole(db, "RoleManager", isSystemRole: false, rolesManage);
        var customRole = TestDb.AddRole(db, "Custom", isSystemRole: false);
        var actor = TestDb.AddUser(db, "rolemanager", Password, isActive: true, actorRole);
        db.SaveChanges();
        var service = CreateService(db, actor.Id);

        await Assert.ThrowsExceptionAsync<ForbiddenAccessException>(
            () => service.ReplaceRolePermissionsAsync(customRole.Id, new([usersManage.Id])));
    }

    [TestMethod]
    public async Task UpdateUserStatus_DisableLastEffectiveAdmin_ShouldThrowValidation()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var managerRole = TestDb.AddRole(db, "Manager", isSystemRole: false, usersManage);
        var admin = TestDb.AddUser(db, "admin", Password, isActive: true, adminRole);
        var manager = TestDb.AddUser(db, "manager", Password, isActive: true, managerRole);
        db.SaveChanges();
        var service = CreateService(db, manager.Id);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateUserStatusAsync(admin.Id, new(false)));

        var reloaded = await db.Users.AsNoTracking().SingleAsync(u => u.Id == admin.Id);
        Assert.IsTrue(reloaded.IsActive, "The last effective admin must stay active.");
    }

    [TestMethod]
    public async Task ReplaceUserRoles_RemoveRoleOfLastEffectiveAdmin_ShouldThrowValidation()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var managerRole = TestDb.AddRole(db, "Manager", isSystemRole: false, usersManage);
        var admin = TestDb.AddUser(db, "admin", Password, isActive: true, adminRole);
        var manager = TestDb.AddUser(db, "manager", Password, isActive: true, managerRole);
        db.SaveChanges();
        var service = CreateService(db, manager.Id);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceUserRolesAsync(admin.Id, new([])));

        var stillAssigned = await db.UserRoles.AsNoTracking().AnyAsync(ur => ur.UserId == admin.Id && ur.RoleId == adminRole.Id);
        Assert.IsTrue(stillAssigned, "Roles of the last effective admin must not be removed.");
    }

    [TestMethod]
    public async Task ReplaceRolePermissions_RemoveLastAdminAccess_ShouldThrowValidation()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var desksView = TestDb.AddPermission(db, Permissions.DesksView);
        var adminRole = TestDb.AddRole(db, "OpsAdmin", isSystemRole: false, adminAccess, usersManage);
        TestDb.AddUser(db, "ops", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.ReplaceRolePermissionsAsync(adminRole.Id, new([desksView.Id])));

        var roleStillHasAdmin = await db.RolePermissions.AsNoTracking()
            .AnyAsync(rp => rp.RoleId == adminRole.Id && rp.PermissionId == adminAccess.Id);
        Assert.IsTrue(roleStillHasAdmin, "Admin permissions of the last effective admin role must remain.");
    }

    [TestMethod]
    public async Task DeleteRole_RoleOfLastEffectiveAdmin_ShouldThrowValidation()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var rolesManage = TestDb.AddPermission(db, Permissions.RolesManage);
        var adminRole = TestDb.AddRole(db, "OpsAdmin", isSystemRole: false, adminAccess, rolesManage);
        TestDb.AddUser(db, "ops", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.DeleteRoleAsync(adminRole.Id));

        Assert.AreEqual(1, await db.Roles.CountAsync(r => r.Id == adminRole.Id));
    }

    [TestMethod]
    public async Task DeleteRole_InUseByUser_ShouldThrowValidation()
    {
        var db = TestDb.Create();
        var editorRole = TestDb.AddRole(db, "Editor", isSystemRole: false);
        TestDb.AddUser(db, "writer", Password, isActive: true, editorRole);
        db.SaveChanges();
        var service = CreateService(db);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.DeleteRoleAsync(editorRole.Id));

        Assert.AreEqual(1, await db.Roles.CountAsync(r => r.Id == editorRole.Id));
    }

    [TestMethod]
    public async Task UpdateUserStatus_DisableAdmin_WhenAnotherEffectiveAdminRemains_ShouldSucceed()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var first = TestDb.AddUser(db, "admin1", Password, isActive: true, adminRole);
        var second = TestDb.AddUser(db, "admin2", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db, second.Id);

        var updated = await service.UpdateUserStatusAsync(first.Id, new(false));

        Assert.IsFalse(updated.IsActive);
    }

    [TestMethod]
    public async Task UpdateUserStatus_Success_ShouldWriteSuccessAuditEvent()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var actor = TestDb.AddUser(db, "actor", Password, isActive: true, adminRole);
        var target = TestDb.AddUser(db, "target", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db, actor.Id, withAudit: true);

        await service.UpdateUserStatusAsync(target.Id, new(false));

        var log = await db.AuditLogs.AsNoTracking().SingleAsync();
        Assert.AreEqual(AuditOperations.UserStatusChange, log.Operation);
        Assert.AreEqual(AuditOutcomes.Success, log.Outcome);
        Assert.AreEqual("actor", log.ActorUsername);
        Assert.AreEqual(target.Id.ToString(), log.TargetId);
        Assert.AreEqual("test-correlation", log.CorrelationId);
        StringAssert.Contains(log.MetadataJson, "\"isActive\":\"False\"");
    }

    [TestMethod]
    public async Task UpdateUserStatus_SelfDisable_ShouldRecordDeniedAndNoSuccess()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var actor = TestDb.AddUser(db, "actor", Password, isActive: true, adminRole);
        db.SaveChanges();
        var service = CreateService(db, actor.Id, withAudit: true);

        await Assert.ThrowsExceptionAsync<ForbiddenAccessException>(
            () => service.UpdateUserStatusAsync(actor.Id, new(false)));

        var logs = await db.AuditLogs.AsNoTracking().ToListAsync();
        Assert.AreEqual(1, logs.Count);
        Assert.AreEqual(AuditOutcomes.Denied, logs[0].Outcome);
        Assert.IsTrue((await db.Users.AsNoTracking().SingleAsync(u => u.Id == actor.Id)).IsActive);
    }

    [TestMethod]
    public async Task UpdateUserStatus_LastAdminFailure_ShouldRecordFailedAndKeepAdminActive()
    {
        var db = TestDb.Create();
        var adminAccess = TestDb.AddPermission(db, Permissions.AdminAccess);
        var usersManage = TestDb.AddPermission(db, Permissions.UsersManage);
        var adminRole = TestDb.AddRole(db, "Admin", isSystemRole: true, adminAccess, usersManage);
        var managerRole = TestDb.AddRole(db, "Manager", isSystemRole: false, usersManage);
        var admin = TestDb.AddUser(db, "admin", Password, isActive: true, adminRole);
        var manager = TestDb.AddUser(db, "manager", Password, isActive: true, managerRole);
        db.SaveChanges();
        var service = CreateService(db, manager.Id, withAudit: true);

        await Assert.ThrowsExceptionAsync<ValidationException>(
            () => service.UpdateUserStatusAsync(admin.Id, new(false)));

        var logs = await db.AuditLogs.AsNoTracking().ToListAsync();
        Assert.AreEqual(1, logs.Count);
        Assert.AreEqual(AuditOutcomes.Failed, logs[0].Outcome);
        Assert.IsFalse(logs.Any(l => l.Outcome == AuditOutcomes.Success));
        Assert.IsTrue((await db.Users.AsNoTracking().SingleAsync(u => u.Id == admin.Id)).IsActive);
    }

    [TestMethod]
    public async Task CreateUser_AuditLog_ShouldNotContainPasswordOrHash()
    {
        var db = CreateSeededDb();
        var service = CreateService(db, withAudit: true);
        const string secret = "VerySecret!Pass123";

        var created = await service.CreateUserAsync(new(
            "audited",
            "audited@test.local",
            secret,
            "کاربر حسابرسی",
            null));

        var log = await db.AuditLogs.AsNoTracking().SingleAsync();
        var user = await db.Users.AsNoTracking().SingleAsync(u => u.Id == created.Id);
        var serialized = $"{log.Operation}|{log.ActorUsername}|{log.Reason}|{log.MetadataJson}|{log.TargetId}";
        Assert.IsFalse(serialized.Contains(secret, StringComparison.Ordinal));
        Assert.IsFalse(serialized.Contains(user.PasswordHash, StringComparison.Ordinal));
        Assert.IsFalse(serialized.Contains("password", StringComparison.OrdinalIgnoreCase));
        Assert.AreEqual(AuditOutcomes.Success, log.Outcome);
    }
}
