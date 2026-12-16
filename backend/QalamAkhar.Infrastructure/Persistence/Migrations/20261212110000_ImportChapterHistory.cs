using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace QalamAkhar.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261212110000_ImportChapterHistory")]
public sealed class ImportChapterHistory : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "ChapterRevisions" (
                "Id", "ChapterId", "Html", "PlainText", "CreatedByUserId",
                "Reason", "ParentRevisionId", "CreatedAt", "CreatedById")
            SELECT version."Id", chapter."Id", version."Content", '', version."CreatedById",
                'Import', lag(version."Id") OVER (
                    PARTITION BY version."DocumentId" ORDER BY version."VersionNumber"),
                version."CreatedAt", version."CreatedById"
            FROM "DocumentVersions" AS version
            JOIN "Documents" AS document ON document."Id" = version."DocumentId"
            JOIN "BookChunks" AS chunk ON chunk."Id" = document."BookChunkId"
            JOIN "Chapters" AS chapter ON chapter."BookId" = chunk."BookDocumentId"
                AND chapter."Index" = chunk."ChunkIndex"
            ON CONFLICT ("Id") DO NOTHING;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
    }
}
