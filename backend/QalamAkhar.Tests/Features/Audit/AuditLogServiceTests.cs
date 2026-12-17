using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Application.Features.Audit.Services;
using QalamAkhar.Domain.Constants;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure;

namespace QalamAkhar.Tests.Features.Audit;

/// <summary>آزمون‌های سرویس ثبت رویداد حسابرسی.</summary>
[TestClass]
public sealed class AuditLogServiceTests
{
    private sealed class TestCurrentUser(Guid? userId) : ICurrentUserService
    {
        public Guid? UserId { get; } = userId;
    }

    private sealed class TestRequestContext(string? correlationId) : IRequestContext
    {
        public string? CorrelationId { get; } = correlationId;
    }

    [TestMethod]
    public async Task RecordAsync_ShouldFillActorRoleCorrelationAndMetadata()
    {
        var db = TestDb.Create();
        var role = TestDb.AddRole(db, "Admin", isSystemRole: true);
        var user = TestDb.AddUser(db, "actor", "Passw0rd!1", isActive: true, role);
        db.SaveChanges();

        var service = new AuditLogService(db, new TestCurrentUser(user.Id), new DateTimeService(), new TestRequestContext("corr-123"));
        await service.RecordAsync(new AuditLogRecord(
            AuditOperations.UserStatusChange,
            "User",
            Guid.NewGuid().ToString(),
            AuditOutcomes.Success,
            Metadata: new Dictionary<string, string?> { ["isActive"] = "False" }));

        var log = await db.AuditLogs.AsNoTracking().SingleAsync();
        Assert.AreEqual(user.Id, log.ActorUserId);
        Assert.AreEqual("actor", log.ActorUsername);
        Assert.AreEqual("Admin", log.ActorRole);
        Assert.AreEqual("corr-123", log.CorrelationId);
        Assert.AreEqual(AuditOutcomes.Success, log.Outcome);
        StringAssert.Contains(log.MetadataJson, "\"isActive\":\"False\"");
    }

    [TestMethod]
    public async Task RecordAsync_WithExplicitAnonymousActor_ShouldLeaveUserIdNull()
    {
        var db = TestDb.Create();
        var service = new AuditLogService(db, new TestCurrentUser(null), new DateTimeService());
        await service.RecordAsync(new AuditLogRecord(
            AuditOperations.AuthLogin,
            "User",
            null,
            AuditOutcomes.Denied,
            "نام کاربری یا رمز نادرست است",
            ActorUsername: "ghost"));

        var log = await db.AuditLogs.AsNoTracking().SingleAsync();
        Assert.IsNull(log.ActorUserId);
        Assert.AreEqual("ghost", log.ActorUsername);
        Assert.AreEqual(AuditOutcomes.Denied, log.Outcome);
        Assert.IsNull(log.MetadataJson);
    }

    [TestMethod]
    public async Task RecordAsync_ShouldTruncateOverlongValues()
    {
        var db = TestDb.Create();
        var service = new AuditLogService(db, new TestCurrentUser(null), new DateTimeService());
        await service.RecordAsync(new AuditLogRecord(
            new string('O', 120),
            new string('T', 100),
            new string('I', 150),
            AuditOutcomes.Failed,
            new string('R', 400)));

        var log = await db.AuditLogs.AsNoTracking().SingleAsync();
        Assert.AreEqual(80, log.Operation.Length);
        Assert.AreEqual(60, log.TargetType.Length);
        Assert.AreEqual(100, log.TargetId!.Length);
        Assert.AreEqual(300, log.Reason!.Length);
    }
}
