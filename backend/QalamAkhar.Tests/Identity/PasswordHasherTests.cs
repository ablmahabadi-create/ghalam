using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Infrastructure.Identity;

namespace QalamAkhar.Tests.Identity;

/// <summary>
/// آزمون‌های هش‌کردن رمز عبور با BCrypt.
/// </summary>
[TestClass]
public sealed class PasswordHasherTests
{
    private readonly PasswordHasher _hasher = new();

    [TestMethod]
    public void Hash_ShouldNotContainPlainTextPassword()
    {
        var hash = _hasher.Hash("Passw0rd!");

        Assert.IsFalse(hash.Contains("Passw0rd!", StringComparison.Ordinal));
    }

    [TestMethod]
    public void Hash_ShouldBeDeterministicForVerification()
    {
        var hash = _hasher.Hash("Passw0rd!");

        Assert.IsTrue(_hasher.Verify(hash, "Passw0rd!"));
    }

    [TestMethod]
    public void Verify_WithWrongPassword_ShouldReturnFalse()
    {
        var hash = _hasher.Hash("Passw0rd!");

        Assert.IsFalse(_hasher.Verify(hash, "WrongPass1!"));
    }

    [TestMethod]
    public void Hash_SamePasswordTwice_ShouldProduceDifferentSalts()
    {
        var firstHash = _hasher.Hash("Passw0rd!");
        var secondHash = _hasher.Hash("Passw0rd!");

        Assert.AreNotEqual(firstHash, secondHash);
    }
}
