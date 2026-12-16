using Microsoft.Extensions.Configuration;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Infrastructure.Persistence.Seeding;

namespace QalamAkhar.Tests.Startup;

[TestClass]
public sealed class StartupDatabasePolicyTests
{
    private static IConfiguration Config(string? value = null)
    {
        var values = new Dictionary<string, string?>();
        if (value is not null)
        {
            values[StartupDatabasePolicy.ConfigurationKey] = value;
        }

        return new ConfigurationBuilder().AddInMemoryCollection(values).Build();
    }

    [TestMethod]
    public void Production_WithoutExplicitFlag_DoesNotInitialize()
    {
        Assert.IsFalse(StartupDatabasePolicy.ShouldInitialize(Config(), "Production"));
    }

    [TestMethod]
    public void Production_WithExplicitTrue_Initializes()
    {
        Assert.IsTrue(StartupDatabasePolicy.ShouldInitialize(Config("true"), "Production"));
    }

    [TestMethod]
    public void Staging_WithoutExplicitFlag_DoesNotInitialize()
    {
        Assert.IsFalse(StartupDatabasePolicy.ShouldInitialize(Config(), "Staging"));
    }

    [TestMethod]
    public void Development_WithoutExplicitFlag_Initializes()
    {
        Assert.IsTrue(StartupDatabasePolicy.ShouldInitialize(Config(), "Development"));
    }

    [TestMethod]
    public void Development_WithExplicitFalse_DoesNotInitialize()
    {
        Assert.IsFalse(StartupDatabasePolicy.ShouldInitialize(Config("false"), "Development"));
    }
}
