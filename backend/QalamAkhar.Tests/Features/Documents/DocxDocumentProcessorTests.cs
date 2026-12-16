using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Infrastructure.Documents;

namespace QalamAkhar.Tests.Features.Documents;

/// <summary>
/// آزمون رفت‌وبرگشت docx: تولید فایل با OpenXml و استخراج دوبارهٔ HTML از آن.
/// </summary>
[TestClass]
public sealed class DocxDocumentProcessorTests
{
    private const string Html = "<h1>عنوان سند</h1><p>این <strong>متن</strong> برای آزمون است.</p>";

    [TestMethod]
    public void CreateDocx_ThenExtract_RoundTripsHeadingsAndText()
    {
        var processor = new DocxDocumentProcessor();

        var bytes = processor.CreateDocx("گزارش آزمون", Html);
        Assert.IsTrue(bytes.Length > 0);

        using var stream = new MemoryStream(bytes);
        var extracted = processor.ExtractHtml(stream);

        StringAssert.Contains(extracted, "گزارش آزمون");
        StringAssert.Contains(extracted, "عنوان سند");
        StringAssert.Contains(extracted, "متن");
        StringAssert.Contains(extracted, "<strong>");
    }

    [TestMethod]
    public void CreateDocx_PlainTextContent_IsPreserved()
    {
        var processor = new DocxDocumentProcessor();

        var bytes = processor.CreateDocx("یادداشت", "<p>خط اول</p><p>خط دوم</p>");

        using var stream = new MemoryStream(bytes);
        var extracted = processor.ExtractHtml(stream);

        StringAssert.Contains(extracted, "خط اول");
        StringAssert.Contains(extracted, "خط دوم");
    }

    [TestMethod]
    public void ExtractHtml_EmptyDocument_ReturnsEmptyParagraph()
    {
        var processor = new DocxDocumentProcessor();
        var bytes = processor.CreateDocx("خالی", string.Empty);

        using var stream = new MemoryStream(bytes);
        var extracted = processor.ExtractHtml(stream);

        Assert.IsFalse(string.IsNullOrWhiteSpace(extracted));
    }
}
