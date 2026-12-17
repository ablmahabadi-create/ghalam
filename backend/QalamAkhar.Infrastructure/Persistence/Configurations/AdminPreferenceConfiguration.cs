using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی جدول AdminPreferences: PK=UserId، FK به Users با CASCADE،
/// PreferencesJson به صورت jsonb و UpdatedAtUtc الزامی.
/// </summary>
public sealed class AdminPreferenceConfiguration : IEntityTypeConfiguration<AdminPreference>
{
    public void Configure(EntityTypeBuilder<AdminPreference> builder)
    {
        builder.ToTable("AdminPreferences");

        builder.HasKey(p => p.UserId);

        builder.Property(p => p.PreferencesJson)
            .HasColumnType("jsonb")
            .IsRequired()
            .HasDefaultValue("{}");

        builder.Property(p => p.UpdatedAtUtc)
            .IsRequired();

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(p => p.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
