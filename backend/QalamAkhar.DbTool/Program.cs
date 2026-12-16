using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Npgsql;
using QalamAkhar.Application.Common.Interfaces;
using QalamAkhar.Infrastructure;
using QalamAkhar.Infrastructure.Identity;
using QalamAkhar.Infrastructure.Persistence;
using QalamAkhar.Infrastructure.Persistence.Seeding;

// ابزار عملیاتی پایگاه داده «قلم آخر»:
//   create  — ساخت بانک در صورت نبودن
//   migrate — اعمال migration ها (یا تا migration هدف با --target)
//   seed    — درج/تکمیل داده‌های اولیه به‌صورت idempotent
//   setup   — create + migrate + seed
//   sql     — اجرای یک دستور SQL و چاپ نتیجه به‌صورت TSV
//
// ایمنی: --connection (یا متغیر ConnectionStrings__Default) اجباری است؛ برای هر فرمان
// نوشتنی باید --yes داده شود یا QALAM_DB_CONFIRM=1 تنظیم باشد. بانک‌های سیستمی رد می‌شوند.

const string usage = """
Usage: QalamAkhar.DbTool <create|migrate|seed|setup|sql> --connection <cs> [--yes] [--target <migration>] [--sql <sql>]
""";

if (args.Length == 0)
{
    Console.Error.WriteLine(usage);
    return 2;
}

var command = args[0].ToLowerInvariant();
string? connectionString = null;
string? target = null;
string? sql = null;
var confirmed = string.Equals(Environment.GetEnvironmentVariable("QALAM_DB_CONFIRM"), "1", StringComparison.Ordinal);

for (var i = 1; i < args.Length; i++)
{
    switch (args[i])
    {
        case "--connection":
            connectionString = i + 1 < args.Length ? args[++i] : null;
            break;
        case "--yes":
            confirmed = true;
            break;
        case "--target":
            target = i + 1 < args.Length ? args[++i] : null;
            break;
        case "--sql":
            sql = i + 1 < args.Length ? args[++i] : null;
            break;
        default:
            Console.Error.WriteLine($"Unknown argument: {args[i]}");
            Console.Error.WriteLine(usage);
            return 2;
    }
}

connectionString ??= Environment.GetEnvironmentVariable("ConnectionStrings__Default");
if (string.IsNullOrWhiteSpace(connectionString))
{
    Console.Error.WriteLine("A connection string is required: pass --connection or set ConnectionStrings__Default.");
    return 2;
}

NpgsqlConnectionStringBuilder parsed;
try
{
    parsed = new NpgsqlConnectionStringBuilder(connectionString);
}
catch (Exception exception) when (exception is ArgumentException or FormatException)
{
    Console.Error.WriteLine($"Invalid connection string: {exception.Message}");
    return 2;
}

var database = parsed.Database ?? string.Empty;
if (string.IsNullOrWhiteSpace(database) ||
    database.Equals("postgres", StringComparison.OrdinalIgnoreCase) ||
    database.Equals("template0", StringComparison.OrdinalIgnoreCase) ||
    database.Equals("template1", StringComparison.OrdinalIgnoreCase))
{
    Console.Error.WriteLine("Refusing to operate on a missing or system database. Set Database in the connection string.");
    return 2;
}

var mutating = command is "create" or "migrate" or "seed" or "setup";
if (!mutating && command != "sql")
{
    Console.Error.WriteLine($"Unknown command: {command}");
    Console.Error.WriteLine(usage);
    return 2;
}

if (mutating && !confirmed)
{
    Console.Error.WriteLine(
        $"This command will modify database '{database}' on {parsed.Host}:{parsed.Port} as '{parsed.Username}'. " +
        "Pass --yes (or set QALAM_DB_CONFIRM=1) to confirm.");
    return 2;
}

Console.Error.WriteLine($"Target: {command} -> {parsed.Host}:{parsed.Port}/{database}");

try
{
    switch (command)
    {
        case "create":
            await CreateDatabaseAsync(parsed, database);
            break;
        case "migrate":
            await MigrateAsync(connectionString, target);
            break;
        case "seed":
            await SeedAsync(connectionString);
            break;
        case "setup":
            await CreateDatabaseAsync(parsed, database);
            await MigrateAsync(connectionString, target);
            await SeedAsync(connectionString);
            break;
        case "sql":
            if (string.IsNullOrWhiteSpace(sql))
            {
                Console.Error.WriteLine("--sql is required for the sql command.");
                return 2;
            }
            await RunSqlAsync(connectionString, sql);
            break;
    }
}
catch (Exception exception)
{
    Console.Error.WriteLine($"{command} failed: {exception.GetType().Name}: {exception.Message}");
    return 1;
}

Console.Error.WriteLine($"{command}: OK");
return 0;

static async Task CreateDatabaseAsync(NpgsqlConnectionStringBuilder parsed, string database)
{
    var maintenance = new NpgsqlConnectionStringBuilder(parsed.ConnectionString)
    {
        Database = "postgres",
        Pooling = false
    };

    await using var connection = new NpgsqlConnection(maintenance.ConnectionString);
    await connection.OpenAsync();

    await using (var exists = new NpgsqlCommand("SELECT 1 FROM pg_database WHERE datname = @name", connection))
    {
        exists.Parameters.AddWithValue("name", database);
        var found = await exists.ExecuteScalarAsync();
        if (found is not null)
        {
            Console.Error.WriteLine($"Database '{database}' already exists.");
            return;
        }
    }

    var quoted = "\"" + database.Replace("\"", "\"\"") + "\"";
    await using var create = new NpgsqlCommand($"CREATE DATABASE {quoted}", connection);
    await create.ExecuteNonQueryAsync();
    Console.Error.WriteLine($"Database '{database}' created.");
}

static AppDbContext CreateContext(string connectionString) =>
    new(new DbContextOptionsBuilder<AppDbContext>().UseNpgsql(connectionString).Options);

static async Task MigrateAsync(string connectionString, string? target)
{
    await using var db = CreateContext(connectionString);
    if (string.IsNullOrWhiteSpace(target))
    {
        await db.Database.MigrateAsync();
    }
    else
    {
        var migrator = db.GetService<IMigrator>();
        await migrator.MigrateAsync(target);
    }
}

static async Task SeedAsync(string connectionString)
{
    var configuration = new ConfigurationBuilder()
        .AddEnvironmentVariables()
        .Build();
    var seedOptions = new AdminSeedOptions();
    configuration.GetSection(AdminSeedOptions.SectionName).Bind(seedOptions);

    using var loggerFactory = LoggerFactory.Create(builder => builder
        .SetMinimumLevel(LogLevel.Information)
        .AddSimpleConsole(options => options.SingleLine = true));
    var environment = new ToolHostEnvironment(Directory.GetCurrentDirectory());

    await using var db = CreateContext(connectionString);
    var initializer = new DbInitializer(
        db,
        new PasswordHasher(),
        new DateTimeService(),
        Options.Create(seedOptions),
        loggerFactory.CreateLogger<DbInitializer>(),
        environment);
    await initializer.SeedAsync();
}

static async Task RunSqlAsync(string connectionString, string sql)
{
    await using var connection = new NpgsqlConnection(connectionString);
    await connection.OpenAsync();
    await using var command = new NpgsqlCommand(sql, connection);
    await using var reader = await command.ExecuteReaderAsync();
    if (reader.FieldCount == 0)
    {
        Console.Error.WriteLine($"rows affected: {reader.RecordsAffected}");
        return;
    }

    while (await reader.ReadAsync())
    {
        var values = new string[reader.FieldCount];
        for (var i = 0; i < reader.FieldCount; i++)
        {
            values[i] = reader.IsDBNull(i) ? string.Empty : Convert.ToString(reader.GetValue(i)) ?? string.Empty;
        }
        Console.WriteLine(string.Join('\t', values));
    }
}

sealed class ToolHostEnvironment : IHostEnvironment
{
    public ToolHostEnvironment(string contentRootPath)
    {
        ContentRootPath = contentRootPath;
    }

    public string EnvironmentName { get; set; } = Environments.Development;
    public string ApplicationName { get; set; } = "QalamAkhar.DbTool";
    public string ContentRootPath { get; set; }
    public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
}
