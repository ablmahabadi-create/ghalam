using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace QalamAkhar.Infrastructure.Persistence.Migrations;

/// <summary>
/// ثبت نقطهٔ ادامهٔ کار در ویرایشگر: آخرین زمان بازکردن کتاب، جای مکان‌نما
/// و نسبت پیمایش صفحه تا کاربر روز بعد دقیقاً از همان محل ادامه دهد.
/// </summary>
[DbContext(typeof(AppDbContext))]
[Migration("20261212090000_AddEditorPosition")]
public sealed class AddEditorPosition : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<int>("EditorCursorOffset", "BookDocuments", type: "integer", nullable: false, defaultValue: 0);
        migrationBuilder.AddColumn<double>("EditorScrollRatio", "BookDocuments", type: "double precision", nullable: false, defaultValue: 0.0);
        migrationBuilder.AddColumn<DateTime>("LastOpenedAtUtc", "BookDocuments", type: "timestamp with time zone", nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn("EditorCursorOffset", "BookDocuments");
        migrationBuilder.DropColumn("EditorScrollRatio", "BookDocuments");
        migrationBuilder.DropColumn("LastOpenedAtUtc", "BookDocuments");
    }
}
