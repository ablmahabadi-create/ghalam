using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

public sealed class ChapterConfiguration : IEntityTypeConfiguration<Chapter>
{
    public void Configure(EntityTypeBuilder<Chapter> builder)
    {
        builder.ToTable("Chapters");
        builder.HasKey(chapter => chapter.Id);
        builder.Property(chapter => chapter.Title).HasMaxLength(300).IsRequired();
        builder.Property(chapter => chapter.OriginalHtml).IsRequired();
        builder.Property(chapter => chapter.CurrentHtml).IsRequired();
        builder.Property(chapter => chapter.ProcessingStatus).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.Property(chapter => chapter.ElementMappingJson).IsRequired();
        builder.Property(chapter => chapter.CurrentRevisionId).IsConcurrencyToken();
        builder.HasOne(chapter => chapter.Book).WithMany(book => book.Chapters).HasForeignKey(chapter => chapter.BookId).OnDelete(DeleteBehavior.Cascade);
        builder.HasIndex(chapter => new { chapter.BookId, chapter.Index }).IsUnique();
        builder.HasOne<ChapterRevision>().WithMany().HasForeignKey(chapter => chapter.CurrentRevisionId).OnDelete(DeleteBehavior.SetNull);
    }
}
