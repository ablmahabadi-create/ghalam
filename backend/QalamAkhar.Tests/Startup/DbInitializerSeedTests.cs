using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence.Seeding;

namespace QalamAkhar.Tests.Startup;

[TestClass]
public sealed class DbInitializerSeedTests
{
    private sealed class CapturingLogger : ILogger<DbInitializer>
    {
        public List<string> Messages { get; } = [];

        public IDisposable? BeginScope<TState>(TState state) where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
            => Messages.Add(formatter(state, exception));
    }

    private static DbInitializer CreateInitializer(
        Infrastructure.Persistence.AppDbContext db,
        AdminSeedOptions options,
        CapturingLogger logger) =>
        new(db, new PasswordHasher(), new DateTimeService(), Options.Create(options), logger);

    [TestMethod]
    public async Task Seed_GeneratesPasswordInFile_NotInLogs_AndRequiresChange()
    {
        await using var db = TestDb.Create();
        var tempDir = Directory.CreateTempSubdirectory("qalam-seed-");
        try
        {
            var passwordFile = Path.Combine(tempDir.FullName, "initial-admin-password.txt");
            var logger = new CapturingLogger();
            var initializer = CreateInitializer(
                db,
                new AdminSeedOptions { Username = "admin", InitialPasswordFile = passwordFile },
                logger);

            await initializer.SeedAsync();

            var admin = await db.Users.SingleAsync(u => u.Username == "admin");
            Assert.IsTrue(admin.MustChangePassword, "First login must require a password change.");
            Assert.IsTrue(File.Exists(passwordFile), "Generated password must be written to the one-time file.");

            var generated = File.ReadAllText(passwordFile).Trim();
            Assert.IsTrue(generated.Length >= 20, "Generated password is too short.");
            Assert.IsTrue(
                new PasswordHasher().Verify(admin.PasswordHash, generated),
                "Password stored in the file must match the admin hash.");

            var allLogs = string.Join("\n", logger.Messages);
            Assert.IsFalse(allLogs.Contains(generated, StringComparison.Ordinal), "The generated password must not appear in logs.");
            Assert.IsTrue(allLogs.Contains(passwordFile, StringComparison.Ordinal), "Logs must point to the one-time password file.");
        }
        finally
        {
            tempDir.Delete(recursive: true);
        }
    }

    [TestMethod]
    public async Task Seed_SecondRun_DoesNotResetPasswordOrDuplicateRows()
    {
        await using var db = TestDb.Create();
        var logger = new CapturingLogger();
        var options = new AdminSeedOptions { Username = "admin", Password = "InitialPass!12345", InitialPasswordFile = null };
        await CreateInitializer(db, options, logger).SeedAsync();

        var userCount = await db.Users.CountAsync();
        var permissionCount = await db.Permissions.CountAsync();
        var menuCount = await db.MenuItems.CountAsync();

        var admin = await db.Users.SingleAsync(u => u.Username == "admin");
        const string customHash = "custom-hash-kept-by-operator";
        admin.PasswordHash = customHash;
        admin.MustChangePassword = false;
        await db.SaveChangesAsync();

        // اجرای دوم با ResetPassword=false و بدون رمز پیکربندی: نباید رمز یا داده تکراری بسازد.
        await CreateInitializer(db, new AdminSeedOptions { Username = "admin" }, logger).SeedAsync();

        var reloaded = await db.Users.AsNoTracking().SingleAsync(u => u.Username == "admin");
        Assert.AreEqual(customHash, reloaded.PasswordHash, "Second seed must not overwrite the admin password hash.");
        Assert.IsFalse(reloaded.MustChangePassword, "Second seed must not force a password change again.");
        Assert.AreEqual(userCount, await db.Users.CountAsync());
        Assert.AreEqual(permissionCount, await db.Permissions.CountAsync());
        Assert.AreEqual(menuCount, await db.MenuItems.CountAsync());
        Assert.AreEqual(permissionCount, await db.Permissions.Select(p => p.Key).Distinct().CountAsync());
    }

    [TestMethod]
    public async Task Seed_NewPermissions_GoToAdminOnly_NotToMember()
    {
        await using var db = TestDb.Create();
        var logger = new CapturingLogger();
        var options = new AdminSeedOptions { Username = "admin", Password = "InitialPass!12345", InitialPasswordFile = null };
        await CreateInitializer(db, options, logger).SeedAsync();

        var newKeys = new[]
        {
            Permissions.AdminStatsView,
            Permissions.BooksMetadataView,
            Permissions.BooksContentView,
            Permissions.BooksContentManage,
            Permissions.BooksFilesDownload,
            Permissions.BooksTrashManage,
            Permissions.BooksProcessingManage,
            Permissions.BooksHealthView,
            Permissions.SettingsView,
            Permissions.SettingsManage,
            Permissions.AuditView,
            Permissions.AuditExport,
            Permissions.SystemHealthView,
            Permissions.ReportsView,
            Permissions.ReportsExport
        };

        var allKeys = await db.Permissions.Select(p => p.Key).ToListAsync();
        foreach (var key in newKeys)
        {
            CollectionAssert.Contains(allKeys, key, $"Seed must contain permission {key}.");
        }

        var adminKeys = await db.Roles
            .Where(r => r.Name == "Admin")
            .SelectMany(r => r.RolePermissions)
            .Select(rp => rp.Permission.Key)
            .ToListAsync();
        foreach (var key in newKeys)
        {
            CollectionAssert.Contains(adminKeys, key, $"Admin role must receive {key}.");
        }

        var memberKeys = await db.Roles
            .Where(r => r.Name == "Member")
            .SelectMany(r => r.RolePermissions)
            .Select(rp => rp.Permission.Key)
            .ToListAsync();
        foreach (var key in newKeys)
        {
            CollectionAssert.DoesNotContain(memberKeys, key, $"Member role must not receive {key}.");
        }
    }
}
