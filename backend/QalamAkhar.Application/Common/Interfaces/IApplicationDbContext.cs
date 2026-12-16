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

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
