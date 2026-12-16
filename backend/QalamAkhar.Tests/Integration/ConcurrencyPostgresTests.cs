using Microsoft.EntityFrameworkCore;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Domain.Entities;
using QalamAkhar.Domain.Enums;
using QalamAkhar.Infrastructure.Persistence;

namespace QalamAkhar.Tests.Integration;

/// <summary>
/// آزمون‌های هم‌زمانی روی PostgreSQL: توکن بازبینی فصل، شیوه‌نامهٔ کتاب و جلوگیری از
/// بازنویسی نوشتهٔ هم‌زمان. در نبود رشتهٔ اتصال، آزمون‌ها نامعلوم (Inconclusive) می‌شوند.
/// </summary>
[TestClass]
public sealed class ConcurrencyPostgresTests
{
    private static string? Connection => Environment.GetEnvironmentVariable("ConnectionStrings__Default");

    private static AppDbContext CreateContext(string connection) =>
        new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connection).Options);

    private sealed record Seed(AppDbContext Setup, User User, Book Book, Chapter Chapter);

    private static async Task<Seed> SeedAsync(string connection)
    {
        var setup = CreateContext(connection);
        await setup.Database.MigrateAsync();

        var user = TestDb.AddUser(setup, "concurrency-" + Guid.NewGuid().ToString("N"), "Passw0rd!");
        var book = new Book
        {
            OwnerUserId = user.Id,
            Title = "کتاب آزمون",
            OriginalFileName = "test.docx",
            OriginalFileKey = $"books/{Guid.NewGuid():N}/original.docx",
            Status = BookStatus.Ready
        };
        setup.Books.Add(book);

        var chapter = new Chapter
        {
            BookId = book.Id,
            Index = 0,
            Title = "فصل یک",
            OriginalHtml = "<p>A</p>",
            CurrentHtml = "<p>A</p>",
            ElementMappingJson = "[1]",
            CurrentRevisionId = Guid.NewGuid(),
            ProcessingStatus = ChapterProcessingStatus.Ready
        };
        setup.Chapters.Add(chapter);
        await setup.SaveChangesAsync();

        return new Seed(setup, user, book, chapter);
    }

    private static async Task CleanupAsync(Seed seed)
    {
        // پاک‌کردن ردیابی قبلی تا حذف کتاب با توکن هم‌زمانی درگیر نشود.
        seed.Setup.ChangeTracker.Clear();

        var book = await seed.Setup.Books
            .IgnoreQueryFilters()
            .SingleOrDefaultAsync(item => item.Id == seed.Book.Id);
        if (book is not null)
        {
            seed.Setup.Books.Remove(book);
        }

        var user = await seed.Setup.Users.SingleOrDefaultAsync(item => item.Id == seed.User.Id);
        if (user is not null)
        {
            seed.Setup.Users.Remove(user);
        }

        await seed.Setup.SaveChangesAsync();
        await seed.Setup.DisposeAsync();
    }

    [TestMethod]
    public async Task Revision_RejectsStaleWriteAfterContentReturnsToOriginal()
    {
        var connection = Connection;
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("PostgreSQL connection is required.");
            return;
        }

        var seed = await SeedAsync(connection);
        try
        {
            await using var first = CreateContext(connection);
            await using var stale = CreateContext(connection);
            var a = await first.Chapters.SingleAsync(c => c.Id == seed.Chapter.Id);
            var old = await stale.Chapters.SingleAsync(c => c.Id == seed.Chapter.Id);

            // متن به B و سپس به A برمی‌گردد؛ تشخیص ABA با توکن بازبینی انجام می‌شود.
            a.CurrentHtml = "<p>B</p>";
            a.CurrentRevisionId = Guid.NewGuid();
            await first.SaveChangesAsync();
            a.CurrentHtml = "<p>A</p>";
            a.CurrentRevisionId = Guid.NewGuid();
            await first.SaveChangesAsync();

            old.CurrentHtml = "<p>stale</p>";
            old.CurrentRevisionId = Guid.NewGuid();
            await Assert.ThrowsExceptionAsync<DbUpdateConcurrencyException>(() => stale.SaveChangesAsync());

            await using var check = CreateContext(connection);
            Assert.AreEqual("<p>A</p>", (await check.Chapters.AsNoTracking().SingleAsync(c => c.Id == seed.Chapter.Id)).CurrentHtml);
        }
        finally
        {
            await CleanupAsync(seed);
        }
    }

    [TestMethod]
    public async Task ConcurrentStyleGuides_SecondWriterCannotOverwriteFirst()
    {
        var connection = Connection;
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("PostgreSQL connection is required for this integration test.");
            return;
        }

        var seed = await SeedAsync(connection);
        try
        {
            await using var first = CreateContext(connection);
            await using var second = CreateContext(connection);
            var a = await first.Books.SingleAsync(item => item.Id == seed.Book.Id);
            var b = await second.Books.SingleAsync(item => item.Id == seed.Book.Id);

            a.StyleGuideJson = "first";
            a.StyleGuideRevision = Guid.NewGuid();
            b.StyleGuideJson = "second";
            b.StyleGuideRevision = Guid.NewGuid();
            await first.SaveChangesAsync();

            await Assert.ThrowsExceptionAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync());

            await using var check = CreateContext(connection);
            Assert.AreEqual("first", (await check.Books.AsNoTracking().SingleAsync(item => item.Id == seed.Book.Id)).StyleGuideJson);
        }
        finally
        {
            await CleanupAsync(seed);
        }
    }

    [TestMethod]
    public async Task ConcurrentWrites_SecondWriterCannotOverwriteFirst()
    {
        var connection = Connection;
        if (string.IsNullOrWhiteSpace(connection))
        {
            Assert.Inconclusive("PostgreSQL connection is required for this integration test.");
            return;
        }

        var seed = await SeedAsync(connection);
        try
        {
            await using var first = CreateContext(connection);
            await using var second = CreateContext(connection);
            var firstCopy = await first.Chapters.SingleAsync(item => item.Id == seed.Chapter.Id);
            var secondCopy = await second.Chapters.SingleAsync(item => item.Id == seed.Chapter.Id);

            firstCopy.CurrentHtml = "<p>ویرایش نخست</p>";
            firstCopy.CurrentRevisionId = Guid.NewGuid();
            secondCopy.CurrentHtml = "<p>ویرایش دوم</p>";
            secondCopy.CurrentRevisionId = Guid.NewGuid();
            await first.SaveChangesAsync();

            await Assert.ThrowsExceptionAsync<DbUpdateConcurrencyException>(() => second.SaveChangesAsync());

            await using var check = CreateContext(connection);
            Assert.AreEqual("<p>ویرایش نخست</p>", (await check.Chapters.AsNoTracking().SingleAsync(item => item.Id == seed.Chapter.Id)).CurrentHtml);
        }
        finally
        {
            await CleanupAsync(seed);
        }
    }
}
