using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace QalamAkhar.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261212120000_ReconcileUneditedChapters")]
public sealed class ReconcileUneditedChapters : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            UPDATE "Chapters" AS chapter
            SET "CurrentHtml" = legacy."Content",
                "WordCount" = legacy."WordCount",
                "IsReviewed" = chunk."IsReviewed"
            FROM "BookChunks" AS chunk
            JOIN "Documents" AS legacy ON legacy."BookChunkId" = chunk."Id"
            WHERE chapter."BookId" = chunk."BookDocumentId"
                AND chapter."Index" = chunk."ChunkIndex"
                AND chapter."CurrentRevisionId" IS NULL
                AND chapter."CurrentHtml" = chapter."OriginalHtml"
                AND NOT legacy."IsDeleted";
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
    }
}
