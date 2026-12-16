using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QalamAkhar.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class SplitAdminAndSitePanels : Migration
    {
        /// <summary>
        /// مسیرهای منوهای قدیمی مبتنی بر تب که در جداسازی پنل‌ها حذف می‌شوند
        /// (جایگزین‌شان مسیرهای مستقل /admin/users و مانند آن است).
        /// </summary>
        private static readonly string[] LegacyTabPaths =
        [
            "/admin?tab=users",
            "/admin?tab=roles",
            "/admin?tab=menus"
        ];

        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // ستون ناحیهٔ منو: منوهای سایت و پنل مدیریت دو ناحیهٔ جدا هستند.
            migrationBuilder.AddColumn<string>(
                name: "Area",
                table: "MenuItems",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "Site");

            // منوهای پنل مدیریت (تمام مسیرهای زیر /admin) به ناحیهٔ Admin منتقل می‌شوند.
            migrationBuilder.Sql("""
                UPDATE "MenuItems"
                SET "Area" = 'Admin'
                WHERE "Path" LIKE '/admin%';
                """);

            // حذف زیرمنوهای قدیمی مبتنی بر تب پنل مدیریت؛ بذرپاشی، مسیرهای مستقل جدید را درج می‌کند.
            migrationBuilder.DeleteData(
                table: "MenuItems",
                keyColumn: "Path",
                keyValues: LegacyTabPaths);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Area",
                table: "MenuItems");
        }
    }
}
