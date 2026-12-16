using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

public sealed class ChapterRevisionConfiguration : IEntityTypeConfiguration<ChapterRevision>
{
    public void Configure(EntityTypeBuilder<ChapterRevision> builder)
    {
        builder.ToTable("ChapterRevisions");
        builder.HasKey(revision => revision.Id);
        builder.Property(revision => revision.Html).IsRequired();
        builder.Property(revision => revision.PlainText).IsRequired();
        builder.Property(revision => revision.Reason).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.HasOne(revision => revision.Chapter).WithMany(chapter => chapter.Revisions).HasForeignKey(revision => revision.ChapterId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<ChapterRevision>().WithMany().HasForeignKey(revision => revision.ParentRevisionId).OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(revision => new { revision.ChapterId, revision.CreatedAt });
    }
}
