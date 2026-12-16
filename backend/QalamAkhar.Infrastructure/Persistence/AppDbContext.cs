using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Infrastructure.Persistence.Configurations;

namespace QalamAkhar.Infrastructure.Persistence;

/// <summary>
/// DbContext اصلی سامانه؛ پیاده‌سازی <see cref="IApplicationDbContext"/> برای لایه Application.
/// موجودیت‌های حسابداری‌شده به‌صورت خودکار در ذخیره‌سازی مقداردهی می‌شوند.
/// </summary>
public class AppDbContext : DbContext, IApplicationDbContext
{
    private readonly ICurrentUserService? _currentUserService;
    private readonly IDateTime? _dateTime;

    public AppDbContext(
        DbContextOptions<AppDbContext> options,
        ICurrentUserService? currentUserService = null,
        IDateTime? dateTime = null)
        : base(options)
    {
        _currentUserService = currentUserService;
        _dateTime = dateTime;
    }

    /// <inheritdoc />
    public DbSet<User> Users => Set<User>();

    /// <inheritdoc />
    public DbSet<Role> Roles => Set<Role>();

    /// <inheritdoc />
    public DbSet<Permission> Permissions => Set<Permission>();

    /// <inheritdoc />
    public DbSet<UserRole> UserRoles => Set<UserRole>();

    /// <inheritdoc />
    public DbSet<RolePermission> RolePermissions => Set<RolePermission>();

    /// <inheritdoc />
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    /// <inheritdoc />
    public DbSet<MenuItem> MenuItems => Set<MenuItem>();

    /// <inheritdoc />
    public DbSet<RoleMenuItem> RoleMenuItems => Set<RoleMenuItem>();

    /// <inheritdoc />
    public DbSet<Book> Books => Set<Book>();

    public DbSet<Chapter> Chapters => Set<Chapter>();

    public DbSet<ChapterRevision> ChapterRevisions => Set<ChapterRevision>();

    public DbSet<Suggestion> Suggestions => Set<Suggestion>();

    /// <inheritdoc />
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);

        // فیلتر کوئری سراسری برای موجودیت‌های حذف‌نرم‌پذیر (Soft Delete).
        foreach (var entityType in modelBuilder.Model.GetEntityTypes()
            .Where(t => typeof(ISoftDeletable).IsAssignableFrom(t.ClrType) && !t.ClrType.IsAbstract))
        {
            var parameter = Expression.Parameter(entityType.ClrType, "entity");
            var property = Expression.Property(parameter, nameof(ISoftDeletable.IsDeleted));
            var body = Expression.Equal(property, Expression.Constant(false));
            var lambda = Expression.Lambda(body, parameter);

            modelBuilder.Entity(entityType.ClrType).HasQueryFilter(lambda);
        }

        base.OnModelCreating(modelBuilder);
    }

    /// <inheritdoc />
    public override int SaveChanges()
    {
        ApplyAuditInformation();
        return base.SaveChanges();
    }

    /// <inheritdoc />
    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyAuditInformation();
        return base.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// مقداردهی خودکار فیلدهای حسابرسی (CreatedAt، CreatedById، UpdatedAt، UpdatedById).
    /// </summary>
    private void ApplyAuditInformation()
    {
        var now = _dateTime?.UtcNow ?? DateTime.UtcNow;
        var currentUserId = _currentUserService?.UserId;

        foreach (var entry in ChangeTracker.Entries<AuditableEntity>())
        {
            switch (entry.State)
            {
                case EntityState.Added:
                    entry.Entity.CreatedAt = now;
                    entry.Entity.CreatedById ??= currentUserId;
                    break;

                case EntityState.Modified:
                    entry.Entity.UpdatedAt = now;
                    entry.Entity.UpdatedById ??= currentUserId;
                    break;
            }
        }
    }
}
