using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Api.Authorization;

namespace QalamAkhar.Tests.Identity;

[TestClass]
public sealed class JwtProductionKeyGuardTests
{
    [TestMethod]
    public void Production_RejectsMissingShortAndPublicExampleKeys()
    {
        Assert.ThrowsException<InvalidOperationException>(() => JwtProductionKeyGuard.Validate(null, false));
        Assert.ThrowsException<InvalidOperationException>(() => JwtProductionKeyGuard.Validate("short", false));
        Assert.ThrowsException<InvalidOperationException>(() => JwtProductionKeyGuard.Validate("QalamAkhar__Development__Signing__Key__0123456789__CHANGE_ME_IN_PRODUCTION", false));
        JwtProductionKeyGuard.Validate(Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)), false);
    }

    [TestMethod]
    public void Development_CanUseExampleKey()
    {
        JwtProductionKeyGuard.Validate("QalamAkhar__Development__Signing__Key__0123456789__CHANGE_ME_IN_PRODUCTION", true);
    }
}
