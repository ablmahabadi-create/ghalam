using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

/// <summary>
/// پیکربندی EF Core کتاب: واحدة Ediitorial، surface برای فصل‌ها و پیشنهادها.
/// </summary>
public sealed class BookConfiguration : IEntityTypeConfiguration<Book>
{
    /// <inheritdoc />
    public void Configure(EntityTypeBuilder<Book> builder)
    {
        builder.ToTable("Books");

        builder.HasKey(b => b.Id);

        builder.Property(b => b.Title)
            .HasMaxLength(300)
            .IsRequired();

        builder.Property(b => b.Author)
            .HasMaxLength(200);

        builder.Property(b => b.Status)
            .HasConversion<string>()
            .HasMaxLength(24)
            .IsRequired();

        builder.Property(b => b.OriginalFileKey)
            .HasMaxLength(500);

        builder.Property(b => b.EditorCursorOffset).IsRequired();

        // Include the style-guide revision in UPDATE predicates to reject concurrent writes.
        builder.Property(b => b.StyleGuideRevision).IsConcurrencyToken();

        builder.HasIndex(b => new { b.OwnerUserId, b.Status });
        builder.HasIndex(b => b.PublisherId);
    }
}
