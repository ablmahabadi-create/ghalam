using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی جدول واسط نقش-منو با کلید اصلی ترکیبی (RoleId, MenuItemId).
/// حذف نقش یا منو، پیوند مربوطه را به‌صورت آبشاری حذف می‌کند.
/// </summary>
public sealed class RoleMenuItemConfiguration : IEntityTypeConfiguration<RoleMenuItem>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<RoleMenuItem> builder)
    {
        builder.ToTable("RoleMenuItems");

        builder.HasKey(rm => new { rm.RoleId, rm.MenuItemId });

        builder.Property(rm => rm.GrantedAt)
            .IsRequired();

        builder.HasOne(rm => rm.Role)
            .WithMany(r => r.RoleMenuItems)
            .HasForeignKey(rm => rm.RoleId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(rm => rm.MenuItem)
            .WithMany(m => m.RoleMenuItems)
            .HasForeignKey(rm => rm.MenuItemId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
