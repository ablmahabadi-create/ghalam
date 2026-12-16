using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Infrastructure.Persistence.Configurations;

public sealed class SuggestionConfiguration : IEntityTypeConfiguration<Suggestion>
{
    public void Configure(EntityTypeBuilder<Suggestion> builder)
    {
        builder.ToTable("Suggestions");
        builder.HasKey(suggestion => suggestion.Id);
        builder.Property(suggestion => suggestion.Category).HasConversion<string>().HasMaxLength(24).IsRequired();
        builder.Property(suggestion => suggestion.Severity).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.Property(suggestion => suggestion.Status).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.Property(suggestion => suggestion.Source).HasConversion<string>().HasMaxLength(16).IsRequired();
        builder.Property(suggestion => suggestion.RuleId).HasMaxLength(80).IsRequired();
        builder.Property(suggestion => suggestion.OriginalText).HasMaxLength(4000).IsRequired();
        builder.Property(suggestion => suggestion.SuggestedText).HasMaxLength(4000).IsRequired();
        builder.Property(suggestion => suggestion.Explanation).HasMaxLength(1000).IsRequired();
        builder.HasOne(suggestion => suggestion.Chapter).WithMany(chapter => chapter.Suggestions).HasForeignKey(suggestion => suggestion.ChapterId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<ChapterRevision>().WithMany().HasForeignKey(suggestion => suggestion.RevisionId).OnDelete(DeleteBehavior.SetNull);
        builder.HasIndex(suggestion => new { suggestion.ChapterId, suggestion.Status });
    }
}
