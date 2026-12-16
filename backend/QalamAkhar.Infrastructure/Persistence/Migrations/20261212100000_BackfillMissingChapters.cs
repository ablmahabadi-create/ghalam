using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace QalamAkhar.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261212100000_BackfillMissingChapters")]
public sealed class BackfillMissingChapters : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            INSERT INTO "Chapters" (
                "Id", "BookId", "Index", "Title", "OriginalHtml", "CurrentHtml",
                "WordCount", "IsReviewed", "ProcessingStatus",
                "CreatedAt", "CreatedById", "UpdatedAt", "UpdatedById")
            SELECT chunk."Id", chunk."BookDocumentId", chunk."ChunkIndex", chunk."ChapterTitle",
                escaped.original_html, COALESCE(document."Content", escaped.current_html),
                COALESCE(document."WordCount", chunk."WordCount"),
                chunk."IsReviewed",
                CASE WHEN chunk."Status" = 'Completed' THEN 'Ready' ELSE chunk."Status" END,
                chunk."CreatedAt", chunk."CreatedById", chunk."UpdatedAt", chunk."UpdatedById"
            FROM "BookChunks" AS chunk
            LEFT JOIN "Documents" AS document ON document."BookChunkId" = chunk."Id"
            CROSS JOIN LATERAL (
                SELECT
                    '<p>' || replace(replace(replace(replace(replace(chunk."OriginalText",
                        '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), chr(13), ''), chr(10), '</p><p>') || '</p>' AS original_html,
                    '<p>' || replace(replace(replace(replace(replace(COALESCE(chunk."EditedText", chunk."OriginalText"),
                        '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), chr(13), ''), chr(10), '</p><p>') || '</p>' AS current_html
            ) AS escaped
            ON CONFLICT ("BookId", "Index") DO NOTHING;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
    }
}
