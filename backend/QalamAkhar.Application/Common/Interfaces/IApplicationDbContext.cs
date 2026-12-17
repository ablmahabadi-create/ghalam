using Microsoft.EntityFrameworkCore;
using QalamAkhar.Domain.Entities;

namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>
/// انتزاع پایگاه داده برای لایه Application.
/// لایه Api هرگز مستقیماً به AppDbContext دسترسی ندارد و تنها از این اینترفیس استفاده می‌کند.
/// </summary>
public interface IApplicationDbContext
{
    DbSet<User> Users { get; }
    DbSet<Role> Roles { get; }
    DbSet<Permission> Permissions { get; }
    DbSet<UserRole> UserRoles { get; }
    DbSet<RolePermission> RolePermissions { get; }
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<MenuItem> MenuItems { get; }
    DbSet<RoleMenuItem> RoleMenuItems { get; }
    DbSet<Book> Books { get; }
    DbSet<Chapter> Chapters { get; }
    DbSet<ChapterRevision> ChapterRevisions { get; }
    DbSet<Suggestion> Suggestions { get; }
    DbSet<AuditLog> AuditLogs { get; }
    DbSet<AdminPreference> AdminPreferences { get; }
    DbSet<PrintDefaultSetting> PrintDefaultSettings { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);

    /// <summary>رد کردن تغییرات ردیابی‌شدهٔ ذخیره‌نشده پس از شکست یک عملیات (برای ثبت امن رویداد شکست).</summary>
    void ResetChangeTracker();

    /// <summary>
    /// اجرای یک تغییر مدیریتی حساس در تراکنش با قفل advisory ثابت (روی پایگاه رابطه‌ای)
    /// تا دو درخواست هم‌زمان نتوانند محافظت از آخرین مدیر مؤثر را دور بزنند.
    /// در پایگاه غیررابطه‌ای (InMemory) فقط عمل را اجرا می‌کند.
    /// </summary>
    Task<T> ExecuteSerializedAdminMutationAsync<T>(Func<Task<T>> action, CancellationToken cancellationToken = default);

    /// <summary>نسخهٔ بدون خروجی <see cref="ExecuteSerializedAdminMutationAsync{T}"/>.</summary>
    Task ExecuteSerializedAdminMutationAsync(Func<Task> action, CancellationToken cancellationToken = default);
}
