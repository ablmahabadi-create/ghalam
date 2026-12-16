using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QalamAkhar.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AttachBookChunksToEditor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "BookChunkId",
                table: "Documents",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Documents_BookChunkId",
                table: "Documents",
                column: "BookChunkId",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Documents_BookChunks_BookChunkId",
                table: "Documents",
                column: "BookChunkId",
                principalTable: "BookChunks",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Documents_BookChunks_BookChunkId",
                table: "Documents");

            migrationBuilder.DropIndex(
                name: "IX_Documents_BookChunkId",
                table: "Documents");

            migrationBuilder.DropColumn(
                name: "BookChunkId",
                table: "Documents");
        }
    }
}
