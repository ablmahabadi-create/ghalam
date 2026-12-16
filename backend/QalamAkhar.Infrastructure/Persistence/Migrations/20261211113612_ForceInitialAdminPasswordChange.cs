using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace QalamAkhar.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class ForceInitialAdminPasswordChange : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "MustChangePassword",
                table: "Users",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("UPDATE \"Users\" SET \"MustChangePassword\" = TRUE WHERE LOWER(\"Username\") = 'admin';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MustChangePassword",
                table: "Users");
        }
    }
}
