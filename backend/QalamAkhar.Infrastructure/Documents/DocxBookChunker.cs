using System.Text.Json;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using FluentValidation;
using Microsoft.Extensions.Options;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// چانک‌بند docx با DocumentFormat.OpenXml:
/// مرز فصل بر اساس سرتیترهای Heading 1/2، بازهٔ واژه از appsettings.json
/// (کمینهٔ مطلوب ۱۹۰، هدف ۳۲۰، سقف ۵۰۰) و شکست فقط در پایان پاراگراف کامل.
/// جدول‌ها یک بلوک اتمیک‌اند و هرگز بین دو چانک نصف نمی‌شوند؛ سرتیتر تنها (Orphan Heading)
/// هرگز در انتهای چانک رها نمی‌شود و به چانک بعدی منتقل می‌گردد.
/// هر چانک ایندکس پاراگراف‌های خود را در ElementMappingJson نگه می‌دارد و همان ترتیب
/// <c>body.Descendants&lt;Paragraph&gt;()</c> است که خروجی روی آن کار می‌کند.
/// </summary>
public sealed class DocxBookChunker : IBookChunker
{
    /// <summary>پسوند عنوان چانک‌های ادامهٔ یک فصل بلند.</summary>
    public const string ContinuationSuffix = " (ادامه)";

    private const string DefaultChapterTitle = "مقدمه";
    private const string ParagraphSeparator = "\n\n";

    private readonly int _minWords;
    private readonly int _targetWords;
    private readonly int _maxWords;
    private readonly IPersianTextNormalizer _normalizer;

    /// <summary>
    /// ساخت چانک‌بند با بازهٔ واژهٔ پیکربندی‌شده و نرمال‌ساز عنوان.
    /// پارامترها اختیاری‌اند تا آزمون‌ها بتوانند با پیش‌فرض‌ها نمونه بسازند.
    /// </summary>
    public DocxBookChunker(IOptions<ChunkingOptions>? options = null, IPersianTextNormalizer? normalizer = null)
    {
        var settings = options?.Value ?? new ChunkingOptions();

        // پیکربندی نامعتبر نباید خط پردازش را بشکند: مقادیر در بازهٔ معنادار نگه داشته می‌شوند.
        _minWords = Math.Max(1, settings.MinWords);
        _maxWords = Math.Max(_minWords, settings.MaxWords);
        _targetWords = Math.Clamp(settings.TargetWords, _minWords, _maxWords);
        _normalizer = normalizer ?? new PersianTextNormalizer();
    }

    /// <inheritdoc />
    public BookChunkingResult Chunk(Stream docxStream)
    {
        DocxPackageSafety.Validate(docxStream);
        using var package = WordprocessingDocument.Open(docxStream, false);
        var body = package.MainDocumentPart?.Document?.Body;

        if (body is null)
        {
            throw new ValidationException("سند ارسالی فاقد بدنهٔ متنی است.");
        }

        // ترتیب باید میان چانک‌بندی و خروجی یکسان بماند؛ همین دنباله مبنای نگاشت است.
        var paragraphs = body.Descendants<Paragraph>().ToList();
        if (paragraphs.Count == 0)
        {
            throw new ValidationException("متنی در فایل ارسالی پیدا نشد.");
        }

        var blocks = BuildBlocks(paragraphs);
        var totalWords = blocks.Sum(block => block.Words);
        if (blocks.Count == 0 || totalWords == 0)
        {
            throw new ValidationException("متنی در فایل ارسالی پیدا نشد.");
        }

        var groups = BuildGroups(blocks);
        BalanceContinuations(groups);

        var drafts = new List<BookChunkDraft>(groups.Count);
        string? chapterTitle = null;

        foreach (var group in groups)
        {
            string title;
            var headingTitle = group[0].HeadingTitle;
            if (headingTitle is not null)
            {
                title = _normalizer.NormalizeTitle(headingTitle);
                chapterTitle = title;
            }
            else if (chapterTitle is null)
            {
                // متن پیش از نخستین سرتیتر.
                title = DefaultChapterTitle;
            }
            else
            {
                title = chapterTitle + ContinuationSuffix;
            }

            var text = string.Join(ParagraphSeparator, group.Select(block => block.Text));
            var indices = group.SelectMany(block => block.ParagraphIndices).ToList();

            drafts.Add(new BookChunkDraft(
                drafts.Count,
                title,
                text,
                CountWords(text),
                JsonSerializer.Serialize(indices)));
        }

        if (drafts.Count == 0)
        {
            throw new ValidationException("متنی در فایل ارسالی پیدا نشد.");
        }

        return new BookChunkingResult(paragraphs.Count, totalWords, drafts);
    }

    /// <summary>
    /// ساخت بلوک‌های اتمیک: هر پاراگراف بدنه یک بلوک و هر جدول (با جدول‌های تودرتویش)
    /// یک بلوک یکپارچه که هرگز نصف نمی‌شود. ایندکس‌ها همان ترتیب Descendants هستند.
    /// </summary>
    private static List<Block> BuildBlocks(IReadOnlyList<Paragraph> paragraphs)
    {
        var blocks = new List<Block>(paragraphs.Count);
        var index = 0;

        while (index < paragraphs.Count)
        {
            // بیرونی‌ترین جدول: جدول‌های تودرتو هم بخشی از همان جدول اتمیک‌اند.
            var table = paragraphs[index].Ancestors<Table>().LastOrDefault();

            if (table is not null)
            {
                var indices = new List<int>();
                while (index < paragraphs.Count &&
                       ReferenceEquals(paragraphs[index].Ancestors<Table>().LastOrDefault(), table))
                {
                    indices.Add(index);
                    index++;
                }

                var tableText = string.Join(
                    ParagraphSeparator,
                    indices.Select(i => paragraphs[i].InnerText ?? string.Empty));

                blocks.Add(new Block(
                    indices,
                    tableText,
                    indices.Sum(i => CountWords(paragraphs[i].InnerText ?? string.Empty)),
                    null));

                continue;
            }

            var text = paragraphs[index].InnerText ?? string.Empty;
            blocks.Add(new Block(
                [index],
                text,
                CountWords(text),
                ResolveHeadingTitle(paragraphs[index])));

            index++;
        }

        return blocks;
    }

    /// <summary>
    /// گروه‌بندی بلوک‌ها به چانک: مرز فصل، سقف واژه در مرز پاراگراف و انتقال سرتیتر تنها.
    /// </summary>
    private List<List<Block>> BuildGroups(List<Block> blocks)
    {
        var groups = new List<List<Block>>();
        var current = new List<Block>();
        var currentWords = 0;

        foreach (var block in blocks)
        {
            // سرتیتر فصل/بخش، چانک تازه باز می‌کند.
            if (block.HeadingTitle is not null && current.Any(item => item.HeadingTitle is null && item.Words > 0))
            {
                Close();
            }

            if (current.Count > 0 && ShouldBreak(currentWords, block.Words))
            {
                // جلوگیری از تیتر تنها: سرتیترهای پایانی چانک به چانک بعدی منتقل می‌شوند.
                var carried = new List<Block>();
                while (current.Count > 0 && current[^1].HeadingTitle is not null)
                {
                    carried.Insert(0, current[^1]);
                    current.RemoveAt(current.Count - 1);
                }

                if (current.Count > 0)
                {
                    Close();
                }

                currentWords = 0;
                foreach (var carriedBlock in carried)
                {
                    current.Add(carriedBlock);
                    currentWords += carriedBlock.Words;
                }
            }

            current.Add(block);
            currentWords += block.Words;
        }

        Close();
        return groups;

        void Close()
        {
            if (current.Count > 0)
            {
                groups.Add(current);
            }

            current = [];
            currentWords = 0;
        }
    }

    /// <summary>
    /// موازنهٔ چانک‌های ادامهٔ کوتاه‌تر از کمینه: نخست پاراگراف‌های پایانی چانک پیشین
    /// (در مرز پاراگراف/جدول کامل) به آن منتقل می‌شوند و اگر باز هم کوتاه بود و در سقف
    /// جا می‌شد، به چانک پیشین می‌چسبد. چانک‌های آغازشده با سرتیتر فصل هرگز ادغام نمی‌شوند.
    /// </summary>
    private void BalanceContinuations(List<List<Block>> groups)
    {
        for (var i = groups.Count - 1; i > 0; i--)
        {
            var group = groups[i];

            if (group[0].HeadingTitle is not null)
            {
                continue;
            }

            var previous = groups[i - 1];
            var previousWords = previous.Sum(block => block.Words);
            var groupWords = group.Sum(block => block.Words);

            // انتقال پاراگراف‌های کامل از انتهای چانک پیشین تا رسیدن به کمینه.
            while (groupWords < _minWords &&
                   previous.Count > 1 &&
                   previousWords - previous[^1].Words >= _minWords &&
                   groupWords + previous[^1].Words <= _maxWords)
            {
                var moved = previous[^1];
                previous.RemoveAt(previous.Count - 1);
                group.Insert(0, moved);
                previousWords -= moved.Words;
                groupWords += moved.Words;
            }

            // اگر با انتقال هم به کمینه نرسید و مجموع دو چانک در سقف جا می‌شد، ادغام می‌شوند.
            if (groupWords < _minWords && previousWords + groupWords <= _maxWords)
            {
                previous.AddRange(group);
                groups.RemoveAt(i);
            }
        }
    }

    /// <summary>
    /// سقف بر کمینهٔ مطلوب اولویت دارد و مرز بخش به تعداد هدف نزدیک می‌ماند.
    /// </summary>
    private bool ShouldBreak(int currentWords, int nextWords) =>
        currentWords > 0 && nextWords > 0 &&
        (currentWords + nextWords > _maxWords ||
         (currentWords >= _minWords &&
          (currentWords >= _targetWords || currentWords + nextWords - _targetWords > _targetWords - currentWords)));

    /// <summary>
    /// عنوان فصل از سرتیترهای Heading 1/2 در سطح بدنه؛ سرتیترهای داخل جدول و
    /// سرتیترهای بدون متن نادیده گرفته می‌شوند.
    /// </summary>
    private static string? ResolveHeadingTitle(Paragraph paragraph)
    {
        if (paragraph.Parent is not Body)
        {
            return null;
        }

        var styleId = paragraph.ParagraphProperties?.ParagraphStyleId?.Val?.Value;
        if (string.IsNullOrWhiteSpace(styleId))
        {
            return null;
        }

        var normalized = styleId.Replace(" ", string.Empty).ToLowerInvariant();
        var isChapterHeading = normalized.Contains("heading1", StringComparison.Ordinal) ||
                               normalized.Contains("heading2", StringComparison.Ordinal);

        var text = paragraph.InnerText ?? string.Empty;
        return isChapterHeading && text.Length > 0 ? text : null;
    }

    /// <summary>یک بلوک اتمیک: پاراگراف(های) به‌هم‌پیوسته، متن، شمار واژه و عنوان سرتیتر.</summary>
    private sealed record Block(
        IReadOnlyList<int> ParagraphIndices,
        string Text,
        int Words,
        string? HeadingTitle);

    private static int CountWords(string text) =>
        string.IsNullOrWhiteSpace(text) ? 0 : text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Length;
}
