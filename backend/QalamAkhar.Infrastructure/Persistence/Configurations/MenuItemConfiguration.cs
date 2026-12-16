using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی EF Core موجودیت منو: ایندکس یکتای مسیر و رابطه بازگشتی والد/فرزند.
/// </summary>
public sealed class MenuItemConfiguration : IEntityTypeConfiguration<MenuItem>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<MenuItem> builder)
    {
        builder.ToTable("MenuItems");

        builder.HasKey(m => m.Id);

        builder.Property(m => m.Title)
            .HasMaxLength(100)
            .IsRequired();

        builder.Property(m => m.Path)
            .HasMaxLength(256)
            .IsRequired();

        builder.HasIndex(m => m.Path)
            .IsUnique();

        builder.Property(m => m.Icon)
            .HasMaxLength(64);

        builder.Property(m => m.SortOrder)
            .IsRequired();

        builder.Property(m => m.RequiredPermission)
            .HasMaxLength(128);

        // ناحیهٔ منو (سایت/مدیریت) به‌صورت رشته ذخیره می‌شود تا در پایگاه داده خوانا باشد.
        builder.Property(m => m.Area)
            .HasConversion<string>()
            .HasMaxLength(16)
            .IsRequired();

        builder.Property(m => m.IsActive)
            .IsRequired();

        builder.HasOne(m => m.Parent)
            .WithMany(m => m.Children)
            .HasForeignKey(m => m.ParentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(m => m.ParentId);
    }
}
