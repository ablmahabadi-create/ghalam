using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Validation;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Application.Features.Books.Services;
using QalamAkhar.Infrastructure.Documents;
using A = DocumentFormat.OpenXml.Drawing;
using DW = DocumentFormat.OpenXml.Drawing.Wordprocessing;
using PIC = DocumentFormat.OpenXml.Drawing.Pictures;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون Round-Trip واقعی: یک فایل docx با سرتیتر، پاراگراف دارای کلمهٔ بولد و ایتالیک،
/// تصویر، جدول و پاورقی ساخته می‌شود، از چانک‌بندی و بازسازی خروجی می‌گذرد و تأیید می‌شود
/// که <c>w:rPr</c>، <c>w:drawing</c>، <c>w:tbl</c> و <c>w:footnoteReference</c>
/// و متن پاورقی ۱۰۰٪ سالم مانده‌اند و فایل اصلی هم تغییر نکرده است.
/// </summary>
[TestClass]
public sealed class DocxBookRoundTripTests
{
    private const string BoldWord = "کلیدواژه";
    private const string ItalicWord = "تأکید";
    private const string FootnoteText = "متن پاورقی آزمایشی برای بازبینی.";

    // یک PNG یک‌پیکسلی معتبر برای ساختن ImagePart.
    private const string TinyPng =
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

    private static readonly string[] TableCells = ["خانهٔ یک", "خانهٔ دو", "خانهٔ سه", "خانهٔ چهار"];

    /// <summary>ساخت سند نمونهٔ کامل: سرتیتر، Runهای قالبت‌دار، تصویر، جدول و پاورقی.</summary>
    private static byte[] BuildRichDocx()
    {
        using var stream = new MemoryStream();
        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new Document(body);

            var imagePart = mainPart.AddImagePart(ImagePartType.Png);
            using (var image = new MemoryStream(Convert.FromBase64String(TinyPng)))
            {
                imagePart.FeedData(image);
            }

            var relationshipId = mainPart.GetIdOfPart(imagePart);

            body.Append(Heading("فصل یکم: آغاز"));

            // پاراگراف با Runهای قالبت‌دار: بولد، ایتالیک، رنگ و فونت اختصاصی.
            body.Append(new Paragraph(
                new Run(new Text("این ") { Space = SpaceProcessingModeValues.Preserve }),
                new Run(
                    new RunProperties(
                        new RunFonts { Ascii = "Times New Roman", HighAnsi = "Times New Roman" },
                        new Bold(),
                        new FontSize { Val = "28" }),
                    new Text(BoldWord)),
                new Run(new Text(" و ") { Space = SpaceProcessingModeValues.Preserve }),
                new Run(
                    new RunProperties(
                        new RunFonts { Ascii = "Georgia" },
                        new Italic(),
                        new Color { Val = "1F4E79" }),
                    new Text(ItalicWord)),
                new Run(new Text(" در متن است.") { Space = SpaceProcessingModeValues.Preserve })));

            // پاراگراف تصویر.
            body.Append(new Paragraph(new Run(BuildInlineDrawing(relationshipId))));

            // جدول دو در دو.
            body.Append(new Table(
                new TableProperties(
                    new TableWidth { Width = "0", Type = TableWidthUnitValues.Auto },
                    new TableBorders(
                        new TopBorder { Val = BorderValues.Single, Size = 6 },
                        new LeftBorder { Val = BorderValues.Single, Size = 6 },
                        new BottomBorder { Val = BorderValues.Single, Size = 6 },
                        new RightBorder { Val = BorderValues.Single, Size = 6 },
                        new InsideHorizontalBorder { Val = BorderValues.Single, Size = 6 },
                        new InsideVerticalBorder { Val = BorderValues.Single, Size = 6 })),
                new TableGrid(
                    new GridColumn { Width = "3000" },
                    new GridColumn { Width = "3000" }),
                new TableRow(
                    new TableCell(new Paragraph(new Run(new Text(TableCells[0])))),
                    new TableCell(new Paragraph(new Run(new Text(TableCells[1]))))),
                new TableRow(
                    new TableCell(new Paragraph(new Run(new Text(TableCells[2])))),
                    new TableCell(new Paragraph(new Run(new Text(TableCells[3])))))));

            // پاراگراف دارای نشانگر پاورقی.
            body.Append(new Paragraph(
                new Run(new Text("جملهٔ پاورقی‌دار ") { Space = SpaceProcessingModeValues.Preserve }),
                new Run(
                    new RunProperties(new VerticalTextAlignment { Val = VerticalPositionValues.Superscript }),
                    new FootnoteReference { Id = 1 }),
                new Run(new Text(" ادامهٔ جمله.") { Space = SpaceProcessingModeValues.Preserve })));

            body.Append(Heading("فصل دوم: پایان"));
            for (var i = 0; i < 5; i++)
            {
                body.Append(new Paragraph(new Run(new Text(
                    $"پاراگراف پایانی شمارهٔ {i} {string.Join(' ', Enumerable.Repeat("واژه", 40))}.")
                { Space = SpaceProcessingModeValues.Preserve })));
            }

            var footnotesPart = mainPart.AddNewPart<FootnotesPart>();
            footnotesPart.Footnotes = new Footnotes(
                new Footnote(new Paragraph(new Run(new Text(string.Empty))))
                {
                    Type = FootnoteEndnoteValues.Separator,
                    Id = -1
                },
                new Footnote(new Paragraph(new Run(new Text(string.Empty))))
                {
                    Type = FootnoteEndnoteValues.ContinuationSeparator,
                    Id = 0
                },
                new Footnote(new Paragraph(new Run(new Text(FootnoteText)))) { Id = 1 });

            mainPart.Document.Save();
            footnotesPart.Footnotes.Save();
        }

        return stream.ToArray();
    }

    private static Paragraph Heading(string text) => new(
        new ParagraphProperties(new ParagraphStyleId { Val = "Heading1" }),
        new Run(new Text(text) { Space = SpaceProcessingModeValues.Preserve }));

    private static Drawing BuildInlineDrawing(string relationshipId) => new(
        new DW.Inline(
            new DW.Extent { Cx = 990000L, Cy = 792000L },
            new DW.DocProperties { Id = 1U, Name = "تصویر آزمایشی" },
            new A.Graphic(
                new A.GraphicData(
                    new PIC.Picture(
                        new PIC.NonVisualPictureProperties(
                            new PIC.NonVisualDrawingProperties { Id = 0U, Name = "pixel.png" },
                            new PIC.NonVisualPictureDrawingProperties()),
                        new PIC.BlipFill(
                            new A.Blip { Embed = relationshipId },
                            new A.Stretch(new A.FillRectangle())),
                        new PIC.ShapeProperties(
                            new A.Transform2D(
                                new A.Offset { X = 0L, Y = 0L },
                                new A.Extents { Cx = 990000L, Cy = 792000L }),
                            new A.PresetGeometry(new A.AdjustValueList())
                            {
                                Preset = A.ShapeTypeValues.Rectangle
                            })))
                {
                    Uri = "http://schemas.openxmlformats.org/drawingml/2006/picture"
                }))
        {
            DistanceFromTop = 0U,
            DistanceFromBottom = 0U,
            DistanceFromLeft = 0U,
            DistanceFromRight = 0U
        });

    private static List<Paragraph> ParagraphsOf(byte[] content)
    {
        using var stream = new MemoryStream(content, writable: false);
        using var package = WordprocessingDocument.Open(stream, false);
        return package.MainDocumentPart!.Document!.Body!.Descendants<Paragraph>().ToList();
    }

    [TestMethod]
    public void RoundTrip_ShouldPreserveFormattingDrawingTableAndFootnotes()
    {
        var original = BuildRichDocx();
        var originalSnapshot = original.ToArray();

        // ۱) چانک‌بندی سند واقعی.
        var chunker = new DocxBookChunker(Options.Create(new ChunkingOptions()), new PersianTextNormalizer());
        var chunking = chunker.Chunk(new MemoryStream(original));

        Assert.AreEqual(2, chunking.Chunks.Count, "دو سرتیتر Heading1 باید دو چانک بسازند.");
        Assert.AreEqual("فصل یکم: آغاز", chunking.Chunks[0].ChapterTitle);
        Assert.AreEqual("فصل دوم: پایان", chunking.Chunks[1].ChapterTitle);
        Assert.IsTrue(chunking.Chunks[0].Text.Contains(BoldWord, StringComparison.Ordinal));
        Assert.IsTrue(chunking.Chunks[0].Text.Contains(ItalicWord, StringComparison.Ordinal));
        Assert.IsTrue(chunking.Chunks[0].Text.Contains("جملهٔ پاورقی‌دار", StringComparison.Ordinal));

        // ۲) ویرایش واقعی متن چانک نخست: یک واژهٔ ساده جایگزین می‌شود.
        var edited = chunking.Chunks[0].Text.Replace("این ", "همین ", StringComparison.Ordinal);
        Assert.AreNotEqual(chunking.Chunks[0].Text, edited, "ویرایش نمونه باید متن را تغییر دهد.");

        var edits = new List<BookChunkEdit>
        {
            new(chunking.Chunks[0].ElementMappingJson, edited),
            new(chunking.Chunks[1].ElementMappingJson, chunking.Chunks[1].Text)
        };

        // ۳) بازسازی خروجی از روی کپی فایل اصلی.
        var exporter = new DocxBookExporter();
        var output = exporter.Export(new MemoryStream(original), edits);

        CollectionAssert.AreEqual(originalSnapshot, original, "فایل اصلی پس از ساخت خروجی نباید تغییر کند.");

        // ۴) خروجی معتبر و بدون افت ساختار است.
        using (var validationStream = new MemoryStream(output, writable: false))
        using (var package = WordprocessingDocument.Open(validationStream, false))
        {
            var errors = new OpenXmlValidator().Validate(package).ToList();
            Assert.AreEqual(
                0,
                errors.Count,
                "خروجی باید معتبر باشد: " + string.Join(" | ", errors.Select(e => e.Description)));
        }

        var paragraphs = ParagraphsOf(output);

        // تأکید و رنگ حفظ می‌شوند؛ فونت و اندازه طبق قالب پیش‌فرض ناشر جایگزین می‌شوند.
        var boldRun = paragraphs.SelectMany(p => p.Descendants<Run>())
            .Single(run => run.InnerText == BoldWord);
        Assert.IsNotNull(boldRun.RunProperties?.Bold);
        Assert.AreEqual("26", boldRun.RunProperties?.FontSize?.Val?.Value);
        Assert.AreEqual("IRLotus", boldRun.RunProperties?.RunFonts?.Ascii?.Value);

        var italicRun = paragraphs.SelectMany(p => p.Descendants<Run>())
            .Single(run => run.InnerText == ItalicWord);
        Assert.IsNotNull(italicRun.RunProperties?.Italic);
        Assert.IsNull(italicRun.RunProperties?.Bold, "کلمهٔ ایتالیک نباید بولد شود.");
        Assert.AreEqual("1F4E79", italicRun.RunProperties?.Color?.Val?.Value);
        Assert.AreEqual("IRLotus", italicRun.RunProperties?.RunFonts?.Ascii?.Value);
        Assert.AreEqual("26", italicRun.RunProperties?.FontSize?.Val?.Value);

        // متن ویراسته در همان پاراگراف نشسته و بقیهٔ متن پاراگراف دست‌نخورده است.
        var editedParagraph = paragraphs.Single(p => p.InnerText.Contains(BoldWord, StringComparison.Ordinal));
        Assert.IsTrue(editedParagraph.InnerText.StartsWith("همین ", StringComparison.Ordinal));
        Assert.IsTrue(editedParagraph.InnerText.EndsWith(" در متن است.", StringComparison.Ordinal));

        // تصویر، جدول و پاورقی ۱۰۰٪ سالم‌اند.
        using (var stream = new MemoryStream(output, writable: false))
        using (var package = WordprocessingDocument.Open(stream, false))
        {
            var body = package.MainDocumentPart!.Document!.Body!;

            Assert.AreEqual(1, body.Descendants<Drawing>().Count(), "تصویر باید دست‌نخورده بماند.");
            Assert.AreEqual(1, body.Descendants<Table>().Count(), "جدول باید دست‌نخورده بماند.");
            Assert.AreEqual(1, body.Descendants<FootnoteReference>().Count(), "نشانگر پاورقی گم شده است.");

            var table = body.Descendants<Table>().Single();
            Assert.AreEqual(
                TableCells.Length,
                table.Descendants<TableCell>().Count(),
                "ساختار سلول‌های جدول عوض شده است.");
            foreach (var cellText in TableCells)
            {
                Assert.IsTrue(
                    table.InnerText.Contains(cellText, StringComparison.Ordinal),
                    $"متن سلول «{cellText}» از جدول حذف شده است.");
            }

            var footnotes = package.MainDocumentPart.FootnotesPart?.Footnotes;
            Assert.IsNotNull(footnotes, "بخش پاورقی باید در خروجی بماند.");
            Assert.IsTrue(
                footnotes.InnerText.Contains(FootnoteText, StringComparison.Ordinal),
                "متن پاورقی حذف یا خراب شده است.");

            // رابطهٔ تصویر باید همچنان معتبر و قابل بازکردن باشد.
            var blip = body.Descendants<A.Blip>().Single();
            var imageRelationship = package.MainDocumentPart.GetPartById(blip.Embed!);
            Assert.IsInstanceOfType<ImagePart>(imageRelationship);
        }
    }

    [TestMethod]
    public void RoundTrip_WithoutEdits_ShouldProduceEquivalentDocument()
    {
        var original = BuildRichDocx();
        var chunker = new DocxBookChunker();
        var chunking = chunker.Chunk(new MemoryStream(original));

        var edits = chunking.Chunks
            .Select(chunk => new BookChunkEdit(chunk.ElementMappingJson, chunk.Text))
            .ToList();

        var output = new DocxBookExporter().Export(new MemoryStream(original), edits);

        using var stream = new MemoryStream(output, writable: false);
        using var package = WordprocessingDocument.Open(stream, false);
        var body = package.MainDocumentPart!.Document!.Body!;

        Assert.AreEqual(1, body.Descendants<Drawing>().Count());
        Assert.AreEqual(1, body.Descendants<Table>().Count());
        Assert.AreEqual(1, body.Descendants<FootnoteReference>().Count());
        Assert.AreEqual(
            ParagraphsOf(original).Count,
            body.Descendants<Paragraph>().Count(),
            "تعداد پاراگراف‌ها نباید عوض شود.");
    }

    [TestMethod]
    public void Export_FromEditorHtml_ShouldKeepEditedTextInSeparateDocxParagraphs()
    {
        using var source = new MemoryStream();
        using (var package = WordprocessingDocument.Create(source, WordprocessingDocumentType.Document, true))
        {
            var main = package.AddMainDocumentPart();
            main.Document = new Document(new Body(
                new Paragraph(new Run(new Text("بند اول"))),
                new Paragraph(new Run(new Text("بند دوم"))),
                new Paragraph(new Run(new Text("بند سوم")))));
            main.Document.Save();
        }
        source.Position = 0;

        var editorHtml = "<p>بند اول ویرایش‌شده</p><p>بند دوم</p><p>بند سوم جدید</p>";
        var mappedText = HtmlText.ToParagraphSeparatedPlainText(editorHtml);
        var exported = new DocxBookExporter().Export(source, [
            new BookChunkEdit("[0,1,2]", mappedText)
        ]);

        var paragraphs = ParagraphsOf(exported);
        Assert.AreEqual("بند اول ویرایش‌شده", string.Concat(paragraphs[0].Descendants<Text>().Select(item => item.Text)));
        Assert.AreEqual("بند دوم", string.Concat(paragraphs[1].Descendants<Text>().Select(item => item.Text)));
        Assert.AreEqual("بند سوم جدید", string.Concat(paragraphs[2].Descendants<Text>().Select(item => item.Text)));
    }
}
