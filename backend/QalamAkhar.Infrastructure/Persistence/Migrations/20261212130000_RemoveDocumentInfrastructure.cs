using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QalamAkhar.Infrastructure.Persistence.Migrations
{
    /// <summary>
    /// حذف کامل زیرساخت سند و گذار به مدل «فقط کتاب».
    /// جدول BookDocuments به Books تغییر نام می‌دهد (داده‌ها حفظ می‌شوند)، نگاشت پاراگراف
    /// فصل‌ها از چانک‌های قدیمی پر می‌شود، اسناد مستقل پیش از حذف در
    /// <c>OrphanDocumentArchive</c> آرشیو می‌شوند و سپس جدول‌های سند حذف می‌گردند.
    /// </summary>
    public partial class RemoveDocumentInfrastructure : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_BookDocuments_BookId",
                table: "Chapters");

            // اسناد مستقل (بدون چانک کتاب) پیش از حذف جدول‌ها با نسخه‌ها و پیشنهادهایشان
            // به‌صورت JSONB آرشیو می‌شوند تا داده‌ای بی‌بازگشت از دست نرود.
            migrationBuilder.Sql(
                """
                CREATE TABLE "OrphanDocumentArchive" (
                    "Id" uuid NOT NULL,
                    "ArchivedAtUtc" timestamp with time zone NOT NULL DEFAULT now(),
                    "Payload" jsonb NOT NULL,
                    CONSTRAINT "PK_OrphanDocumentArchive" PRIMARY KEY ("Id")
                );
                """);

            migrationBuilder.Sql(
                """
                INSERT INTO "OrphanDocumentArchive" ("Id", "Payload")
                SELECT d."Id",
                       jsonb_build_object(
                           'document', to_jsonb(d),
                           'versions', COALESCE((
                               SELECT jsonb_agg(to_jsonb(v) ORDER BY v."VersionNumber")
                               FROM "DocumentVersions" v
                               WHERE v."DocumentId" = d."Id"), '[]'::jsonb),
                           'suggestions', COALESCE((
                               SELECT jsonb_agg(to_jsonb(s))
                               FROM "DocumentSuggestions" s
                               WHERE s."DocumentId" = d."Id"), '[]'::jsonb))
                FROM "Documents" d
                WHERE d."BookChunkId" IS NULL;
                """);

            migrationBuilder.AddColumn<string>(
                name: "ElementMappingJson",
                table: "Chapters",
                type: "text",
                nullable: false,
                defaultValue: "");

            // نگاشت پاراگراف‌های هر فصل از چانک هم‌شمارهٔ همان کتاب گرفته می‌شود؛
            // بدون آن، خروجی Word برای فصل‌های قدیمی قابل ساخت نیست.
            migrationBuilder.Sql(
                """
                UPDATE "Chapters" AS c
                SET "ElementMappingJson" = bc."ElementMappingJson"
                FROM "BookChunks" AS bc
                INNER JOIN "BookDocuments" AS bd ON bd."Id" = bc."BookDocumentId"
                WHERE bd."Id" = c."BookId" AND bc."ChunkIndex" = c."Index";
                """);

            migrationBuilder.RenameTable(
                name: "BookDocuments",
                newName: "Books");

            migrationBuilder.RenameColumn(
                name: "UserId",
                table: "Books",
                newName: "OwnerUserId");

            migrationBuilder.RenameColumn(
                name: "OriginalFilePath",
                table: "Books",
                newName: "OriginalFileKey");

            migrationBuilder.RenameIndex(
                name: "IX_BookDocuments_UserId_Status",
                table: "Books",
                newName: "IX_Books_OwnerUserId_Status");

            migrationBuilder.AlterColumn<string>(
                name: "OriginalFileName",
                table: "Books",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(300)",
                oldMaxLength: 300);

            migrationBuilder.AlterColumn<string>(
                name: "ErrorMessage",
                table: "Books",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(1000)",
                oldMaxLength: 1000,
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Author",
                table: "Books",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PublisherId",
                table: "Books",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "LastOpenedChapterId",
                table: "Books",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Books_PublisherId",
                table: "Books",
                column: "PublisherId");

            migrationBuilder.DropTable(
                name: "ChunkSuggestions");

            migrationBuilder.DropTable(
                name: "DocumentSuggestions");

            migrationBuilder.DropTable(
                name: "DocumentVersions");

            migrationBuilder.DropTable(
                name: "Documents");

            migrationBuilder.DropTable(
                name: "BookChunks");

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_Books_BookId",
                table: "Chapters",
                column: "BookId",
                principalTable: "Books",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Chapters_Books_BookId",
                table: "Chapters");

            migrationBuilder.DropIndex(
                name: "IX_Books_PublisherId",
                table: "Books");

            migrationBuilder.DropColumn(
                name: "Author",
                table: "Books");

            migrationBuilder.DropColumn(
                name: "PublisherId",
                table: "Books");

            migrationBuilder.DropColumn(
                name: "LastOpenedChapterId",
                table: "Books");

            migrationBuilder.AlterColumn<string>(
                name: "ErrorMessage",
                table: "Books",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "OriginalFileName",
                table: "Books",
                type: "character varying(300)",
                maxLength: 300,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.RenameIndex(
                name: "IX_Books_OwnerUserId_Status",
                table: "Books",
                newName: "IX_BookDocuments_UserId_Status");

            migrationBuilder.RenameColumn(
                name: "OriginalFileKey",
                table: "Books",
                newName: "OriginalFilePath");

            migrationBuilder.RenameColumn(
                name: "OwnerUserId",
                table: "Books",
                newName: "UserId");

            migrationBuilder.RenameTable(
                name: "Books",
                newName: "BookDocuments");

            migrationBuilder.DropColumn(
                name: "ElementMappingJson",
                table: "Chapters");

            migrationBuilder.CreateTable(
                name: "BookChunks",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BookDocumentId = table.Column<Guid>(type: "uuid", nullable: false),
                    ChapterTitle = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    ChunkIndex = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    EditedText = table.Column<string>(type: "text", nullable: true),
                    ElementMappingJson = table.Column<string>(type: "text", nullable: false),
                    IsReviewed = table.Column<bool>(type: "boolean", nullable: false),
                    OriginalText = table.Column<string>(type: "text", nullable: false),
                    ProcessedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    WordCount = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BookChunks", x => x.Id);
                    table.ForeignKey(
                        name: "FK_BookChunks_BookDocuments_BookDocumentId",
                        column: x => x.BookDocumentId,
                        principalTable: "BookDocuments",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ChunkSuggestions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BookChunkId = table.Column<Guid>(type: "uuid", nullable: false),
                    Category = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    EndOffset = table.Column<int>(type: "integer", nullable: false),
                    Explanation = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    OriginalText = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    StartOffset = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    SuggestedText = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedById = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChunkSuggestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ChunkSuggestions_BookChunks_BookChunkId",
                        column: x => x.BookChunkId,
                        principalTable: "BookChunks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "Documents",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BookChunkId = table.Column<Guid>(type: "uuid", nullable: true),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Content = table.Column<string>(type: "text", nullable: false),
                    ContentRevision = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    DeletedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    GoalsJson = table.Column<string>(type: "text", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    OverallScore = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    WordCount = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Documents", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Documents_BookChunks_BookChunkId",
                        column: x => x.BookChunkId,
                        principalTable: "BookChunks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_Documents_Users_UserId",
                        column: x => x.UserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "DocumentSuggestions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DocumentId = table.Column<Guid>(type: "uuid", nullable: false),
                    Category = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    EndOffset = table.Column<int>(type: "integer", nullable: false),
                    Explanation = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    OriginalText = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    RuleId = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    Severity = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    StartOffset = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    SuggestedText = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: false),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedById = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DocumentSuggestions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DocumentSuggestions_Documents_DocumentId",
                        column: x => x.DocumentId,
                        principalTable: "Documents",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "DocumentVersions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DocumentId = table.Column<Guid>(type: "uuid", nullable: false),
                    ChangeNote = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    Content = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    CreatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    GoalsJson = table.Column<string>(type: "text", nullable: true),
                    OverallScore = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedById = table.Column<Guid>(type: "uuid", nullable: true),
                    VersionNumber = table.Column<int>(type: "integer", nullable: false),
                    WordCount = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DocumentVersions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_DocumentVersions_Documents_DocumentId",
                        column: x => x.DocumentId,
                        principalTable: "Documents",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BookChunks_BookDocumentId_ChunkIndex",
                table: "BookChunks",
                columns: new[] { "BookDocumentId", "ChunkIndex" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BookChunks_BookDocumentId_Status",
                table: "BookChunks",
                columns: new[] { "BookDocumentId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_ChunkSuggestions_BookChunkId_Status",
                table: "ChunkSuggestions",
                columns: new[] { "BookChunkId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_Documents_BookChunkId",
                table: "Documents",
                column: "BookChunkId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Documents_UserId_IsDeleted_UpdatedAt",
                table: "Documents",
                columns: new[] { "UserId", "IsDeleted", "UpdatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Documents_UserId_Title",
                table: "Documents",
                columns: new[] { "UserId", "Title" });

            migrationBuilder.CreateIndex(
                name: "IX_DocumentSuggestions_DocumentId_Category",
                table: "DocumentSuggestions",
                columns: new[] { "DocumentId", "Category" });

            migrationBuilder.CreateIndex(
                name: "IX_DocumentSuggestions_DocumentId_Status",
                table: "DocumentSuggestions",
                columns: new[] { "DocumentId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_DocumentVersions_CreatedAt",
                table: "DocumentVersions",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_DocumentVersions_DocumentId_VersionNumber",
                table: "DocumentVersions",
                columns: new[] { "DocumentId", "VersionNumber" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Chapters_BookDocuments_BookId",
                table: "Chapters",
                column: "BookId",
                principalTable: "BookDocuments",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            // آرشیو اسناد مستقل در بازگردانی حذف می‌شود؛ محتوای آن به همین دلیل
            // پیش از بازگردانی دستی باید استخراج شود.
            migrationBuilder.Sql("DROP TABLE \"OrphanDocumentArchive\";");
        }
    }
}
