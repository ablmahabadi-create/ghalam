using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using FluentValidation;
using Microsoft.Extensions.Options;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Features.Books.Processing;
using QalamAkhar.Infrastructure.Documents;

namespace QalamAkhar.Tests.Features.Books;

/// <summary>
/// آزمون‌های چانک‌بند docx: مرز فصل با Heading 1/2، بازهٔ واژهٔ پیکربندی‌شده،
/// شکست فقط در مرز پاراگراف، یکپارچگی جدول و جلوگیری از تیتر تنها.
/// </summary>
[TestClass]
public sealed class DocxBookChunkerTests
{
    private static DocxBookChunker CreateChunker(ChunkingOptions? options = null) =>
        new(Options.Create(options ?? new ChunkingOptions()), new PersianTextNormalizer());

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

    private static Paragraph Paragraph(string text, string? style = null, bool bold = false)
    {
        var paragraph = new Paragraph();
        if (style is not null)
        {
            paragraph.Append(new ParagraphProperties(new ParagraphStyleId { Val = style }));
        }

        var run = new Run();
        if (bold)
        {
            run.Append(new RunProperties(new Bold()));
        }

        run.Append(new Text(text) { Space = SpaceProcessingModeValues.Preserve });
        paragraph.Append(run);
        return paragraph;
    }

    private static void AppendParagraph(Body body, string text, string? style = null, bool bold = false) =>
        body.Append(Paragraph(text, style, bold));

    /// <summary>پاراگراف‌های هم‌اندازه برای ساختن فصل بلند.</summary>
    private static IReadOnlyList<string> RepeatParagraphs(Body body, string prefix, int count, int wordsPerParagraph)
    {
        var result = new List<string>(count);
        for (var i = 0; i < count; i++)
        {
            var sentence = $"{prefix} {string.Join(' ', Enumerable.Repeat("واژه", wordsPerParagraph))} پایان {i}.";
            result.Add(sentence);
            AppendParagraph(body, sentence);
        }

        return result;
    }

    private static List<int> Mapping(BookChunkDraft chunk) =>
        JsonSerializer.Deserialize<List<int>>(chunk.ElementMappingJson)!;

    [TestMethod]
    public void Chunk_WithHeadings_ShouldSplitAtHeading1And2()
    {
        var chunker = CreateChunker();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "مقدمهٔ کتاب به فارسی.");
            AppendParagraph(body, "فصل اول: آشنایی", "Heading1");
            AppendParagraph(body, "پاراگراف اول فصل اول.");
            AppendParagraph(body, "پاراگراف دوم فصل اول.");
            AppendParagraph(body, "بخش دوم فصل", "Heading2");
            AppendParagraph(body, "پاراگراف بخش دوم.");
            AppendParagraph(body, "فصل دوم: پایانی", "Heading1");
            AppendParagraph(body, "پاراگراف فصل دوم.");
        }));

        var result = chunker.Chunk(stream);

        // هر دو سطح Heading 1 و Heading 2 مرز چانک‌اند: مقدمه، فصل اول، بخش دوم، فصل دوم.
        Assert.AreEqual(4, result.Chunks.Count);
        Assert.AreEqual("مقدمه", result.Chunks[0].ChapterTitle);
        Assert.AreEqual("فصل اول: آشنایی", result.Chunks[1].ChapterTitle);
        Assert.AreEqual("بخش دوم فصل", result.Chunks[2].ChapterTitle);
        Assert.AreEqual("فصل دوم: پایانی", result.Chunks[3].ChapterTitle);
        Assert.IsTrue(result.Chunks[0].Text.Contains("مقدمهٔ کتاب"));
        Assert.IsTrue(result.Chunks[1].Text.Contains("پاراگراف اول فصل اول"));
        Assert.IsFalse(result.Chunks[1].Text.Contains("پاراگراف بخش دوم"));
        Assert.IsTrue(result.Chunks[2].Text.Contains("پاراگراف بخش دوم"));
        Assert.IsFalse(result.Chunks[2].Text.Contains("پاراگراف فصل دوم"));
        Assert.IsTrue(result.Chunks[3].Text.Contains("پاراگراف فصل دوم"));
        CollectionAssert.AreEqual(new[] { 0, 1, 2, 3 }, result.Chunks.Select(c => c.ChunkIndex).ToList());
    }

    [TestMethod]
    public void Chunk_WithLongChapter_ShouldSplitAtParagraphBoundaryOnly()
    {
        var chunker = CreateChunker();
        var sentences = new List<string>();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "فصل بلند", "Heading1");
            sentences.AddRange(RepeatParagraphs(body, "جملهٔ آزمایشی", 40, 60));
        }));

        var result = chunker.Chunk(stream);

        Assert.IsTrue(result.Chunks.Count >= 2, "فصل بلند باید به چند چانک بشکند.");
        Assert.AreEqual("فصل بلند", result.Chunks[0].ChapterTitle);
        Assert.IsTrue(result.Chunks[1].ChapterTitle.StartsWith("فصل بلند (ادامه)", StringComparison.Ordinal));

        var options = new ChunkingOptions();
        foreach (var chunk in result.Chunks)
        {
            // سقف سخت ۱۲۰۰ واژه رعایت شده است.
            Assert.IsTrue(chunk.WordCount <= options.MaxWords,
                $"چانک {chunk.ChunkIndex} با {chunk.WordCount} واژه از سقف گذشت.");

            // هیچ جمله‌ای نصف نشده باشد: هر پاراگراف کامل سرجایش در یکی از چانک‌ها دیده شود.
            foreach (var sentence in sentences)
            {
                Assert.IsTrue(
                    result.Chunks.Any(c => c.Text.Contains(sentence, StringComparison.Ordinal)),
                    "یک پاراگراف کامل بین دو چانک گم یا نصف شده است.");
            }
        }

        // مجموع واژه‌ها حفظ شده باشد: واژه‌های همهٔ پاراگراف‌ها + سرتیترها، بدون گم شدن.
        Assert.AreEqual(result.TotalWords, result.Chunks.Sum(c => c.WordCount));
    }

    [TestMethod]
    public void Chunk_WithShortChapterTail_ShouldKeepChunksInsideMinAndMax()
    {
        var chunker = CreateChunker();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "فصل موازنه", "Heading1");
            RepeatParagraphs(body, "بند آزمایشی", 15, 85);
        }));

        var result = chunker.Chunk(stream);
        var options = new ChunkingOptions();

        Assert.IsTrue(result.Chunks.Count >= 2, "فصل باید به چند چانک بشکند.");
        foreach (var chunk in result.Chunks)
        {
            Assert.IsTrue(chunk.WordCount <= options.MaxWords,
                $"چانک {chunk.ChunkIndex} از سقف گذشت: {chunk.WordCount}");
            Assert.IsTrue(chunk.WordCount >= options.MinWords,
                $"چانک ادامهٔ {chunk.ChunkIndex} از کمینه کمتر است: {chunk.WordCount}");
        }
    }

    [TestMethod]
    public void Chunk_ShouldNeverSplitTableBetweenChunks()
    {
        var chunker = CreateChunker();
        const int bodyParagraphsBefore = 14;
        const int tableParagraphs = 8;
        const int bodyParagraphsAfter = 5;

        var tableTexts = Enumerable.Range(0, tableParagraphs)
            .Select(i => $"سلول جدول {i} {string.Join(' ', Enumerable.Repeat("واژه", 60))}")
            .ToList();

        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "فصل با جدول", "Heading1");
            RepeatParagraphs(body, "بند پیش از جدول", bodyParagraphsBefore, 80);

            body.Append(new Table(
                new TableGrid(new GridColumn { Width = "4000" }),
                new TableRow(new TableCell(tableTexts
                    .Select(text => new Paragraph(new Run(new Text(text) { Space = SpaceProcessingModeValues.Preserve })))
                    .ToList()))));

            RepeatParagraphs(body, "بند پس از جدول", bodyParagraphsAfter, 80);
        }));

        var result = chunker.Chunk(stream);

        var tableIndices = Enumerable
            .Range(1 + bodyParagraphsBefore, tableParagraphs)
            .ToList();

        var chunkOfTable = result.Chunks
            .Where(chunk => Mapping(chunk).Contains(tableIndices[0]))
            .ToList();

        Assert.AreEqual(1, chunkOfTable.Count, "پاراگراف نخست جدول باید تنها در یک چانک باشد.");
        foreach (var index in tableIndices)
        {
            Assert.IsTrue(Mapping(chunkOfTable[0]).Contains(index),
                $"پاراگراف جدول {index} از چانک جدول جدا شده است؛ جدول نباید نصف شود.");
        }

        // جدول در خروجی یکپارچه و کامل است.
        Assert.IsTrue(chunkOfTable[0].Text.Contains(tableTexts[^1], StringComparison.Ordinal));
    }

    [TestMethod]
    public void Chunk_ShouldNotLeaveHeadingAloneAtEndOfChunk()
    {
        var chunker = CreateChunker();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "فصل نخست", "Heading1");
            RepeatParagraphs(body, "بند بلند", 14, 80);
            AppendParagraph(body, "بخش پایانی", "Heading2");
            AppendParagraph(body, "پاراگراف زیر بخش پایانی.");
        }));

        var result = chunker.Chunk(stream);

        foreach (var chunk in result.Chunks)
        {
            Assert.IsFalse(
                chunk.Text.EndsWith("بخش پایانی", StringComparison.Ordinal),
                $"چانک {chunk.ChunkIndex} با تیتر تنها و بدون پاراگراف زیرمجموعه تمام شده است.");
        }

        // سرتیتر همراه پاراگراف زیرمجموعهٔ خودش در یک چانک است.
        var headingChunk = result.Chunks.Single(c => c.ChapterTitle == "بخش پایانی");
        Assert.IsTrue(headingChunk.Text.Contains("پاراگراف زیر بخش پایانی", StringComparison.Ordinal));
        Assert.IsTrue(headingChunk.Text.StartsWith("بخش پایانی", StringComparison.Ordinal));
    }

    [TestMethod]
    public void Chunk_ShouldMapAllParagraphsInDocumentOrder()
    {
        var chunker = CreateChunker();
        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "پاراگراف صفر");
            AppendParagraph(body, "فصل یک", "Heading1");
            AppendParagraph(body, "پاراگراف داخل فصل");
            AppendParagraph(body, "نویسهٔ جدول", "Heading2");

            // جدول: پاراگراف‌های سلول هم باید در نگاشت بیایند.
            var cell = new TableCell(new Paragraph(new Run(new Text("متن داخل جدول"))));
            body.Append(new Table(new TableGrid(new GridColumn { Width = "4000" }), new TableRow(cell)));

            AppendParagraph(body, "پاراگراف پس از جدول");
        }));

        var result = chunker.Chunk(stream);

        var allIndices = result.Chunks.SelectMany(Mapping).OrderBy(i => i).ToList();

        Assert.AreEqual(6, result.TotalParagraphs);
        CollectionAssert.AreEqual(Enumerable.Range(0, 6).ToList(), allIndices);
        Assert.IsTrue(result.Chunks[2].Text.Contains("متن داخل جدول"), "پاراگراف داخل جدول باید در چانک بیاید.");
    }

    [TestMethod]
    public void Chunk_ShouldRespectConfiguredWordBounds()
    {
        var options = new ChunkingOptions { MinWords = 120, TargetWords = 260, MaxWords = 300 };
        var chunker = CreateChunker(options);

        using var stream = new MemoryStream(BuildDocx(body =>
        {
            AppendParagraph(body, "فصل کوتاه‌سقف", "Heading1");
            RepeatParagraphs(body, "بند", 20, 40);
        }));

        var result = chunker.Chunk(stream);

        Assert.IsTrue(result.Chunks.Count >= 2);
        foreach (var chunk in result.Chunks)
        {
            Assert.IsTrue(chunk.WordCount <= options.MaxWords,
                $"چانک {chunk.ChunkIndex} با {chunk.WordCount} واژه از سقف پیکربندی گذشت.");
        }
    }

    [TestMethod]
    public void ChunkingOptions_ShouldUseRequestedDefaults()
    {
        var options = new ChunkingOptions();

        Assert.AreEqual(190, options.MinWords);
        Assert.AreEqual(320, options.TargetWords);
        Assert.AreEqual(500, options.MaxWords);
        Assert.AreEqual("BookChunking", ChunkingOptions.SectionName);
    }

    [TestMethod]
    public void Chunk_WithEmptyDocument_ShouldThrowValidation()
    {
        var chunker = CreateChunker();
        using var stream = new MemoryStream(BuildDocx(body => { }));

        Assert.ThrowsException<ValidationException>(() => chunker.Chunk(stream));
    }
}
