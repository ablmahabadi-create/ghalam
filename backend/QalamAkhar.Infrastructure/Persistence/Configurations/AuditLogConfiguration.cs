using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی جدول AuditLogs: طول فیلدها، FK عامل با SET NULL و ایندکس‌های
/// فهرست/فیلتر/ردیابی طبق DATABASE.md بخش ۷.۱.
/// </summary>
public sealed class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<AuditLog> builder)
    {
        builder.ToTable("AuditLogs");

        builder.HasKey(a => a.Id);

        builder.Property(a => a.OccurredAtUtc)
            .IsRequired();

        builder.Property(a => a.ActorUsername)
            .HasMaxLength(100)
            .IsRequired()
            .HasDefaultValue(string.Empty);

        builder.Property(a => a.ActorRole)
            .HasMaxLength(64);

        builder.Property(a => a.Operation)
            .HasMaxLength(80)
            .IsRequired();

        builder.Property(a => a.TargetType)
            .HasMaxLength(60)
            .IsRequired();

        builder.Property(a => a.TargetId)
            .HasMaxLength(100);

        builder.Property(a => a.Outcome)
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(a => a.Reason)
            .HasMaxLength(300);

        builder.Property(a => a.CorrelationId)
            .HasMaxLength(64);

        builder.Property(a => a.MetadataJson)
            .HasColumnType("jsonb");

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(a => a.ActorUserId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(a => a.OccurredAtUtc)
            .IsDescending()
            .HasDatabaseName("IX_AuditLogs_OccurredAtUtc");

        builder.HasIndex(a => new { a.ActorUserId, a.OccurredAtUtc })
            .IsDescending(false, true)
            .HasDatabaseName("IX_AuditLogs_ActorUserId_OccurredAtUtc");

        builder.HasIndex(a => new { a.TargetType, a.TargetId, a.OccurredAtUtc })
            .IsDescending(false, false, true)
            .HasDatabaseName("IX_AuditLogs_TargetType_TargetId_OccurredAtUtc");

        builder.HasIndex(a => new { a.Operation, a.OccurredAtUtc })
            .IsDescending(false, true)
            .HasDatabaseName("IX_AuditLogs_Operation_OccurredAtUtc");

        builder.HasIndex(a => a.CorrelationId)
            .HasFilter("\"CorrelationId\" IS NOT NULL")
            .HasDatabaseName("IX_AuditLogs_CorrelationId");
    }
}
