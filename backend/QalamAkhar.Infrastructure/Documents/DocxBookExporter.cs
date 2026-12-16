using System.Text;
using System.Text.Json;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using Microsoft.Extensions.Configuration;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// سازندهٔ خروجی از کپی فایل اصلی؛ متن با نگاشت پاراگراف و Run جایگزین می‌شود،
/// سپس قالب ناشر اعمال می‌شود. این روش حفظ کامل قالب یا همهٔ ساختارهای پیچیده را تضمین نمی‌کند.
/// نگاشت نامعتبر و تغییر تعداد پاراگراف‌ها به‌جای خروجی ناقص با خطا رد می‌شوند.
/// </summary>
public sealed class DocxBookExporter(IConfiguration? configuration = null) : IBookExporter
{
    private const string ParagraphSeparator = "\n\n";

    /// <inheritdoc />
    public byte[] Export(Stream originalDocx, IReadOnlyList<BookChunkEdit> edits, string? bodyFont = null, string? headingFont = null)
    {
        DocxPackageSafety.Validate(originalDocx);
        using var buffer = new MemoryStream();
        originalDocx.CopyTo(buffer);
        buffer.Position = 0;

        using (var package = WordprocessingDocument.Open(buffer, true))
        {
            var document = package.MainDocumentPart?.Document;
            var body = document?.Body;

            if (body is null || document is null)
                throw new ConflictException("ساختار متن فایل Word معتبر نیست؛ خروجی ساخته نشد.");

            ApplyEdits(body, edits);
            PublisherBookFormatting.Apply(
                package.MainDocumentPart!, body,
                configuration?["PublisherExport:Language"], configuration?["PublisherExport:Trim"], bodyFont, headingFont);
            document.Save();
        }

        return buffer.ToArray();
    }

    private static void ApplyEdits(Body body, IReadOnlyList<BookChunkEdit> edits)
    {
        var paragraphs = body.Descendants<Paragraph>().ToList();
        var used = new HashSet<int>();
        // Validate the entire export before applying anything; never produce a
        // seemingly successful file with silently omitted or merged edits.
        var validated = new List<(List<int> Mapping, string[] Lines)>();
        foreach (var edit in edits)
        {
            var mapping = ParseMapping(edit.ElementMappingJson);
            if (mapping.Count == 0 || mapping.Any(index => index < 0 || index >= paragraphs.Count || !used.Add(index)))
                throw new ConflictException("نگاشت بخش کتاب به پاراگراف‌های فایل اصلی نامعتبر است؛ خروجی ساخته نشد.");

            var lines = edit.EditedText.Split(ParagraphSeparator);
            if (lines.Length != mapping.Count)
                throw new ConflictException("تعداد پاراگراف‌های یکی از بخش‌ها تغییر کرده است؛ برای جلوگیری از حذف یا ادغام متن، خروجی ساخته نشد. تعداد پاراگراف‌ها را به حالت اولیه برگردانید و دوباره تلاش کنید.");
            validated.Add((mapping, lines));
        }

        foreach (var (mapping, lines) in validated)
            for (var k = 0; k < mapping.Count; k++)
                ApplyParagraphText(paragraphs[mapping[k]], lines[k]);
    }

    private static List<int> ParseMapping(string json)
    {
        try
        {
            var mapping = JsonSerializer.Deserialize<List<int>>(json);
            return mapping ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    /// <summary>
    /// اعمال متن ویراسته روی یک پاراگراف با کمترین تغییر ممکن:
    /// پیشوند/پسوند مشترک دست‌نخورده می‌ماند و فقط بازهٔ میانی در همان Runهایی که
    /// آن بازه را پوشش می‌دهند جایگزین می‌شود، بنابراین قالب درون‌خطی حفظ می‌گردد.
    /// </summary>
    private static void ApplyParagraphText(Paragraph paragraph, string newText)
    {
        // متن هر پاراگراف چانک بدون شکست خط است؛ برای امنیت، شکست خط احتمالی به فاصله تبدیل می‌شود.
        var replacementText = newText
            .Replace("\r\n", " ", StringComparison.Ordinal)
            .Replace('\r', ' ')
            .Replace('\n', ' ');

        var segments = paragraph.Descendants<Text>().ToList();
        var originalText = Concatenate(segments);

        if (string.Equals(originalText, replacementText, StringComparison.Ordinal))
        {
            return;
        }

        if (segments.Count == 0)
        {
            // پاراگراف بدون Run متنی (مثلاً فقط تصویر): یک Run ساده به انتها افزوده می‌شود.
            paragraph.Append(new Run(new Text(replacementText) { Space = SpaceProcessingModeValues.Preserve }));
            return;
        }

        var prefix = 0;
        while (prefix < originalText.Length &&
               prefix < replacementText.Length &&
               originalText[prefix] == replacementText[prefix])
        {
            prefix++;
        }

        var suffix = 0;
        while (suffix < originalText.Length - prefix &&
               suffix < replacementText.Length - prefix &&
               originalText[originalText.Length - 1 - suffix] == replacementText[replacementText.Length - 1 - suffix])
        {
            suffix++;
        }

        var endExclusive = originalText.Length - suffix;
        var replacement = replacementText.Substring(prefix, replacementText.Length - prefix - suffix);

        // Run لنگر: Runی که بازهٔ تغییر از آن آغاز می‌شود؛ متن جایگزین قالب همان Run را می‌گیرد.
        var anchorIndex = segments.Count - 1;
        var runningOffset = 0;
        for (var i = 0; i < segments.Count; i++)
        {
            var length = segments[i].Text.Length;
            if (prefix >= runningOffset && prefix <= runningOffset + length)
            {
                anchorIndex = i;
                break;
            }

            runningOffset += length;
        }

        runningOffset = 0;
        for (var i = 0; i < segments.Count; i++)
        {
            var segment = segments[i];
            var original = segment.Text;
            var segmentStart = runningOffset;
            var segmentEnd = runningOffset + original.Length;
            runningOffset = segmentEnd;

            if (i == anchorIndex)
            {
                var localStart = Math.Clamp(prefix - segmentStart, 0, original.Length);
                var localEnd = Math.Clamp(endExclusive - segmentStart, localStart, original.Length);

                segment.Text = string.Concat(
                    original.AsSpan(0, localStart),
                    replacement,
                    original.AsSpan(localEnd));

                segment.Space = SpaceProcessingModeValues.Preserve;
                continue;
            }

            // Runهای دیگر فقط در همان بازهٔ حذف‌شده تغییر می‌کنند؛ قالبشان دست‌نخورده است.
            if (segmentEnd <= prefix || segmentStart >= endExclusive)
            {
                continue;
            }

            var cutStart = Math.Clamp(prefix - segmentStart, 0, original.Length);
            var cutEnd = Math.Clamp(endExclusive - segmentStart, cutStart, original.Length);

            segment.Text = string.Concat(
                original.AsSpan(0, cutStart),
                original.AsSpan(cutEnd));

            segment.Space = SpaceProcessingModeValues.Preserve;
        }
    }

    private static string Concatenate(IEnumerable<Text> segments)
    {
        var builder = new StringBuilder();
        foreach (var segment in segments)
        {
            builder.Append(segment.Text);
        }

        return builder.ToString();
    }
}
