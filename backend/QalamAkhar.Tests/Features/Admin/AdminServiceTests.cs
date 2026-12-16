using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Admin.Services;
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

    private static AdminService CreateService(AppDbContext db)
    {
        return new AdminService(
            db,
            new PasswordHasher(),
            new DateTimeService(),
            new CreateRoleRequestValidator(),
            new UpdateRoleRequestValidator(),
            new ReplaceRolePermissionsRequestValidator(),
            new CreateUserRequestValidator(),
            new ReplaceUserRolesRequestValidator());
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
}
