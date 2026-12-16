using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace QalamAkhar.Infrastructure.Persistence.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261209010000_AddBookStyleGuide")]
public sealed class AddBookStyleGuide : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>("StyleGuideJson", "BookDocuments", type: "text", nullable: true);
        migrationBuilder.AddColumn<Guid>("StyleGuideRevision", "BookDocuments", type: "uuid", nullable: false, defaultValue: Guid.Empty);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn("StyleGuideJson", "BookDocuments");
        migrationBuilder.DropColumn("StyleGuideRevision", "BookDocuments");
    }
}
