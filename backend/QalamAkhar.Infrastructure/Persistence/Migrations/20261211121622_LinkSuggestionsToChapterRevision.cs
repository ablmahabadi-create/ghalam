using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QalamAkhar.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class LinkSuggestionsToChapterRevision : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_Suggestions_RevisionId",
                table: "Suggestions",
                column: "RevisionId");

            migrationBuilder.AddForeignKey(
                name: "FK_Suggestions_ChapterRevisions_RevisionId",
                table: "Suggestions",
                column: "RevisionId",
                principalTable: "ChapterRevisions",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Suggestions_ChapterRevisions_RevisionId",
                table: "Suggestions");

            migrationBuilder.DropIndex(
                name: "IX_Suggestions_RevisionId",
                table: "Suggestions");
        }
    }
}
