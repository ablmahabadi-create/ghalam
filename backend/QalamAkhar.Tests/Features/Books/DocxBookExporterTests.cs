using System.IO.Compression;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Infrastructure.Documents;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون‌های خروجی docx: ویرایش در سطح Run و حفظ قالب درون‌خطی،
/// دست‌نخوردگی فایل اصلی و رد ایمن نگاشت ناسازگار.
/// </summary>
[TestClass]
public sealed class DocxBookExporterTests
{
    private static byte[] BuildDocx(Action<Body> build)
    {
        using var stream = new MemoryStream();
        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new DocumentFormat.OpenXml.Wordprocessing.Document(body);
            build(body);
            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    [TestMethod]
    public void Export_ShouldKeepRunEmphasisAndApplyPublisherTypography()
    {
        var docx = BuildDocx(body =>
        {
            var paragraph = new Paragraph(
                new Run(new Text("مقدمه ") { Space = SpaceProcessingModeValues.Preserve }),
                new Run(
                    new RunProperties(
                        new Bold(),
                        new Italic(),
                        new RunFonts { Ascii = "Arial" },
                        new FontSize { Val = "28" }),
                    new Text("کلیدواژه")),
                new Run(new Text(" پایان") { Space = SpaceProcessingModeValues.Preserve }));

            body.Append(paragraph);
        });

        const string edited = "پیش‌گفتار تازه کلیدواژه پایان";
        var exporter = new DocxBookExporter();

        var result = exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[0]", edited)]);

        using var package = WordprocessingDocument.Open(new MemoryStream(result), false);
        var paragraph = package.MainDocumentPart!.Document!.Body!.Descendants<Paragraph>().Single();

        Assert.AreEqual(edited, paragraph.InnerText);

        var runs = paragraph.Descendants<Run>().ToList();
        Assert.AreEqual(3, runs.Count, "هیچ Runی نباید حذف یا اضافه شود.");

        // تأکید درون‌خطی حفظ می‌شود، اما قالب ناشر فونت و اندازه را تغییر می‌دهد.
        var keyword = runs.Single(run => run.InnerText == "کلیدواژه");
        Assert.IsNotNull(keyword.RunProperties?.Bold);
        Assert.IsNotNull(keyword.RunProperties?.Italic);
        Assert.AreEqual("IRLotus", keyword.RunProperties?.RunFonts?.Ascii?.Value);
        Assert.AreEqual("26", keyword.RunProperties?.FontSize?.Val?.Value);

        // قالب ناشر به Run پایانی نیز اعمال می‌شود، ولی متن و تأکید آن تغییر نمی‌کند.
        Assert.IsNotNull(runs[^1].RunProperties);
        Assert.IsNull(runs[^1].RunProperties?.Bold);
        Assert.IsNull(runs[^1].RunProperties?.Italic);
        Assert.AreEqual(" پایان", runs[^1].InnerText);
    }

    [TestMethod]
    public void Export_SystemFontOverridesBodyAndHeadingButKeepsSpecialPublisherFonts()
    {
        var source = BuildDocx(body =>
        {
            body.Append(new Paragraph(new Run(new Text("متن"))));
            body.Append(new Paragraph(new ParagraphProperties(new ParagraphStyleId { Val = "Heading1" }), new Run(new Text("تیتر"))));
            body.Append(new Paragraph(new ParagraphProperties(new ParagraphStyleId { Val = "QuranVerse" }), new Run(new Text("آیه"))));
            body.Append(new Paragraph(new ParagraphProperties(new ParagraphStyleId { Val = "Arabic" }), new Run(new Text("عربی"))));
        });
        var result = new DocxBookExporter().Export(new MemoryStream(source), [], "Test Body", "Test Heading");
        using var package = WordprocessingDocument.Open(new MemoryStream(result), false);
        var paragraphs = package.MainDocumentPart!.Document!.Body!.Elements<Paragraph>().ToArray();
        var names = paragraphs.Select(p => p.Descendants<Run>().First().RunProperties!.RunFonts!.ComplexScript!.Value).ToArray();
        CollectionAssert.AreEqual(new[] { "Test Body", "Test Heading", "KFGQPC Uthman Taha Naskh", "Taher" }, names);
        Assert.AreEqual("متن", paragraphs[0].InnerText);
        Assert.AreEqual("تیتر", paragraphs[1].InnerText);
    }

    [TestMethod]
    public void Export_ShouldReferenceCustomFontByNameWithoutEmbeddingFontFiles()
    {
        // قرارداد خروجی Word: فقط نام فونت نوشته می‌شود؛ فایل فونت هرگز در بسته جاسازی نمی‌شود.
        var source = BuildDocx(body => body.Append(new Paragraph(new Run(new Text("متن لاتین و فارسی")))));
        var result = new DocxBookExporter().Export(new MemoryStream(source), [], "Vazirmatn", "Vazirmatn");

        using var package = WordprocessingDocument.Open(new MemoryStream(result), false);
        var fonts = package.MainDocumentPart!.Document!.Body!.Descendants<Run>().Single().RunProperties!.RunFonts!;
        CollectionAssert.AreEqual(
            new[] { "Vazirmatn", "Vazirmatn", "Vazirmatn", "Vazirmatn" },
            new[] { fonts.Ascii?.Value, fonts.HighAnsi?.Value, fonts.ComplexScript?.Value, fonts.EastAsia?.Value },
            "نام فونت باید برای متن لاتین، فارسی و نگاره‌های شرقی یکسان نوشته شود.");

        Assert.IsNull(package.MainDocumentPart.FontTablePart, "جدول فونت جاسازی‌شده نباید ساخته شود.");

        using var archive = new ZipArchive(new MemoryStream(result), ZipArchiveMode.Read);
        var embedded = archive.Entries
            .Select(entry => entry.FullName)
            .Where(name => name.EndsWith(".odttf", StringComparison.OrdinalIgnoreCase) ||
                           name.EndsWith(".ttf", StringComparison.OrdinalIgnoreCase) ||
                           name.EndsWith(".otf", StringComparison.OrdinalIgnoreCase) ||
                           name.EndsWith(".woff", StringComparison.OrdinalIgnoreCase) ||
                           name.EndsWith(".woff2", StringComparison.OrdinalIgnoreCase))
            .ToArray();
        Assert.AreEqual(0, embedded.Length, $"فایل فونت نباید در بسته باشد: {string.Join(", ", embedded)}");
    }

    [TestMethod]
    public void Export_WithMismatchedMapping_ShouldFailRatherThanDropOrMergeText()
    {
        var docx = BuildDocx(body =>
            body.Append(new Paragraph(new Run(new Text("متن اصلی دست‌نخورده.")))));
        var exporter = new DocxBookExporter();
        Assert.ThrowsException<ConflictException>(() => exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[0]", "خط اول\n\nخط دوم")]));
        var twoParagraphs = BuildDocx(body => { body.Append(new Paragraph(new Run(new Text("اول")))); body.Append(new Paragraph(new Run(new Text("دوم")))); });
        Assert.ThrowsException<ConflictException>(() => exporter.Export(new MemoryStream(twoParagraphs), [new BookChunkEdit("[0,1]", "خط اول")]));
        Assert.ThrowsException<ConflictException>(() => exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[]", "خط اول")]));
        Assert.ThrowsException<ConflictException>(() => exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[99]", "خط اول")]));
        Assert.ThrowsException<ConflictException>(() => exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[0]", "یک"), new BookChunkEdit("[0]", "دو")]));
    }

    [TestMethod]
    public void Export_ShouldNotModifyOriginalStreamContent()
    {
        var docx = BuildDocx(body =>
            body.Append(new Paragraph(new Run(new Text("متن اصلی.")))));

        var snapshot = docx.ToArray();
        var exporter = new DocxBookExporter();

        _ = exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[0]", "متن ویراسته.")]);

        CollectionAssert.AreEqual(snapshot, docx, "فایل اصلی هرگز نباید تغییر کند.");
    }

    [TestMethod]
    public void Export_ShouldKeepRunPropertiesOfRunsWhoseTextIsRemoved()
    {
        // Runی که متنش با ویرایش حذف می‌شود نباید حذف گردد؛ قالب آن برای ویرایش‌های بعدی می‌ماند.
        var docx = BuildDocx(body =>
        {
            var paragraph = new Paragraph(
                new Run(new Text("جملهٔ اول.")),
                new Run(new RunProperties(new Bold()), new Text("جملهٔ دوم.")));

            body.Append(paragraph);
        });

        var exporter = new DocxBookExporter();
        var result = exporter.Export(new MemoryStream(docx), [new BookChunkEdit("[0]", "جملهٔ اول ویراسته.")]);

        using var package = WordprocessingDocument.Open(new MemoryStream(result), false);
        var paragraphs = package.MainDocumentPart!.Document!.Body!.Descendants<Paragraph>().ToList();

        Assert.AreEqual(1, paragraphs.Count);
        Assert.AreEqual("جملهٔ اول ویراسته.", paragraphs[0].InnerText);

        var runs = paragraphs[0].Descendants<Run>().ToList();
        Assert.AreEqual(2, runs.Count, "Runها هرگز حذف نمی‌شوند.");
        Assert.IsNotNull(runs[1].RunProperties?.Bold, "قالب Run دوم باید باقی بماند.");
    }
}
