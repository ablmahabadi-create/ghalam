using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Fakes;

/// <summary>
/// کارخانهٔ دامنهٔ آزمایشی برای سرویس‌های پس‌زمینه که فقط به <see cref="AppDbContext"/> نیاز دارند.
/// </summary>
internal sealed class TestScopeFactory(AppDbContext db) : IServiceScopeFactory
{
    public IServiceScope CreateScope() => new TestScope(db);
}

internal sealed class TestScope(AppDbContext db) : IServiceScope
{
    public IServiceProvider ServiceProvider { get; } = new TestServiceProvider(db);

    public void Dispose()
    {
    }
}

internal sealed class TestServiceProvider(AppDbContext db) : IServiceProvider
{
    public object? GetService(Type serviceType) =>
        serviceType == typeof(IApplicationDbContext) || serviceType == typeof(AppDbContext)
            ? db
            : null;
}
