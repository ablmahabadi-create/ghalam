using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using QalamAkhar.Application.Common.Interfaces;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// تبدیل دوطرفهٔ docx و HTML با DocumentFormat.OpenXml.
/// در خواندن، سبک‌های پرکاربرد (Bold/Italic/Underline و سرفصل‌ها) به تگ‌های HTML نگاشت می‌شوند
/// و در نوشتن، متن راست‌به‌چپ با قلم فارسی تولید می‌شود.
/// </summary>
public sealed partial class DocxDocumentProcessor : IDocxProcessor
{
    private const int BodyFontSize = 22;
    private const int HeadingOneFontSize = 32;
    private const int HeadingTwoFontSize = 28;
    private const int HeadingThreeFontSize = 24;
    private const string ComplexScriptFont = "Tahoma";

    [GeneratedRegex(@"<\s*(h1|h2|h3|p|li|blockquote)\b[^>]*>(.*?)<\s*/\s*\1\s*>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.CultureInvariant)]
    private static partial Regex BlockRegex();

    [GeneratedRegex(@"<\s*(/?)(strong|b|em|i|u|a|span|code)\b[^>]*>", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex InlineTagRegex();

    [GeneratedRegex(@"<\s*br\s*/?\s*>", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex BreakRegex();

    /// <inheritdoc />
    public string ExtractHtml(Stream stream)
    {
        using var package = WordprocessingDocument.Open(stream, false);
        var body = package.MainDocumentPart?.Document?.Body;

        if (body is null)
        {
            return "<p></p>";
        }

        var builder = new StringBuilder();

        foreach (var element in body.Elements())
        {
            switch (element)
            {
                case Paragraph paragraph:
                    AppendParagraphHtml(builder, paragraph);
                    break;

                case Table table:
                    foreach (var row in table.Elements<TableRow>())
                    {
                        foreach (var cell in row.Elements<TableCell>())
                        {
                            foreach (var cellParagraph in cell.Elements<Paragraph>())
                            {
                                AppendParagraphHtml(builder, cellParagraph);
                            }
                        }
                    }

                    break;
            }
        }

        var html = builder.ToString();
        return html.Length == 0 ? "<p></p>" : html;
    }

    /// <inheritdoc />
    public byte[] CreateDocx(string title, string html)
    {
        using var stream = new MemoryStream();

        using (var package = WordprocessingDocument.Create(stream, WordprocessingDocumentType.Document))
        {
            var mainPart = package.AddMainDocumentPart();
            var body = new Body();
            mainPart.Document = new Document(body);

            body.Append(BuildParagraph("h1", WebUtility.HtmlEncode(title)));

            var blocks = BlockRegex().Matches(BreakRegex().Replace(html, "\n"));
            if (blocks.Count == 0)
            {
                var text = Regex.Replace(html, "<[^>]+>", string.Empty);
                if (!string.IsNullOrWhiteSpace(text))
                {
                    body.Append(BuildParagraph("p", WebUtility.HtmlEncode(WebUtility.HtmlDecode(text))));
                }
            }
            else
            {
                foreach (Match match in blocks)
                {
                    body.Append(BuildParagraph(match.Groups[1].Value.ToLowerInvariant(), match.Groups[2].Value));
                }
            }

            mainPart.Document.Save();
        }

        return stream.ToArray();
    }

    private static void AppendParagraphHtml(StringBuilder builder, Paragraph paragraph)
    {
        var tag = ResolveTag(paragraph);

        builder.Append('<').Append(tag).Append('>');

        foreach (var run in paragraph.Descendants<Run>())
        {
            var properties = run.RunProperties;
            var text = ExtractRunText(run);

            if (text.Length == 0)
            {
                continue;
            }

            var encoded = WebUtility.HtmlEncode(text).Replace("\n", "<br/>");
            var isBold = properties?.Bold is not null && (properties.Bold.Val?.Value ?? true);
            var isItalic = properties?.Italic is not null && (properties.Italic.Val?.Value ?? true);
            var isUnderline = properties?.Underline?.Val is not null && properties.Underline.Val.Value != UnderlineValues.None;

            if (isUnderline)
            {
                encoded = $"<u>{encoded}</u>";
            }

            if (isItalic)
            {
                encoded = $"<em>{encoded}</em>";
            }

            if (isBold)
            {
                encoded = $"<strong>{encoded}</strong>";
            }

            builder.Append(encoded);
        }

        builder.Append("</").Append(tag).Append('>');
    }

    private static string ExtractRunText(Run run)
    {
        var builder = new StringBuilder();

        foreach (var child in run.ChildElements)
        {
            switch (child)
            {
                case Text text:
                    builder.Append(text.Text);
                    break;

                case TabChar:
                    builder.Append(' ');
                    break;

                case Break or CarriageReturn:
                    builder.Append('\n');
                    break;

                case NoBreakHyphen:
                    builder.Append('-');
                    break;
            }
        }

        return builder.ToString();
    }

    private static string ResolveTag(Paragraph paragraph)
    {
        var styleId = paragraph.ParagraphProperties?.ParagraphStyleId?.Val?.Value;
        if (string.IsNullOrWhiteSpace(styleId))
        {
            return "p";
        }

        var normalized = styleId.Replace(" ", string.Empty).ToLowerInvariant();

        if (normalized.Contains("title", StringComparison.Ordinal) ||
            normalized.Contains("heading1", StringComparison.Ordinal))
        {
            return "h1";
        }

        if (normalized.Contains("heading2", StringComparison.Ordinal))
        {
            return "h2";
        }

        if (normalized.Contains("heading3", StringComparison.Ordinal))
        {
            return "h3";
        }

        return "p";
    }

    private static Paragraph BuildParagraph(string tag, string innerHtml)
    {
        var paragraph = new Paragraph();

        var properties = new ParagraphProperties(new BiDi());
        if (tag == "h1" || tag == "h2" || tag == "h3")
        {
            properties.Append(new SpacingBetweenLines { Before = "240", After = "120" });
        }
        else if (tag == "li")
        {
            properties.Append(new Indentation { Left = "360" });
        }

        paragraph.Append(properties);

        var headingLevel = tag switch
        {
            "h1" => 1,
            "h2" => 2,
            "h3" => 3,
            _ => 0
        };

        if (tag == "li")
        {
            AppendRun(paragraph, "• ", headingLevel, false, false, false);
        }

        AppendInline(paragraph, innerHtml, headingLevel);
        return paragraph;
    }

    private static void AppendInline(Paragraph paragraph, string html, int headingLevel)
    {
        var state = new InlineState();
        var index = 0;

        foreach (Match match in InlineTagRegex().Matches(html))
        {
            var text = html.Substring(index, match.Index - index);
            AppendText(paragraph, WebUtility.HtmlDecode(text), headingLevel, state);
            index = match.Index + match.Length;

            var isClosing = match.Groups[1].Value == "/";
            var tag = match.Groups[2].Value.ToLowerInvariant();

            if (isClosing)
            {
                state.Remove(tag);
            }
            else
            {
                state.Add(tag);
            }
        }

        AppendText(paragraph, WebUtility.HtmlDecode(html[index..]), headingLevel, state);
    }

    private static void AppendText(Paragraph paragraph, string text, int headingLevel, InlineState state)
    {
        if (text.Length == 0)
        {
            return;
        }

        var parts = text.Replace("\r\n", "\n").Split('\n');
        for (var i = 0; i < parts.Length; i++)
        {
            if (i > 0)
            {
                paragraph.Append(new Run(new Break()));
            }

            if (parts[i].Length > 0)
            {
                AppendRun(
                    paragraph,
                    parts[i],
                    headingLevel,
                    state.IsBold,
                    state.IsItalic,
                    state.IsUnderline);
            }
        }
    }

    private static void AppendRun(
        Paragraph paragraph,
        string text,
        int headingLevel,
        bool bold,
        bool italic,
        bool underline)
    {
        var properties = new RunProperties(
            new RunFonts { ComplexScript = ComplexScriptFont, Ascii = ComplexScriptFont, HighAnsi = ComplexScriptFont },
            new RightToLeftText(),
            new FontSize { Val = FontSizeFor(headingLevel).ToString() },
            new FontSizeComplexScript { Val = FontSizeFor(headingLevel).ToString() });

        if (bold || headingLevel > 0)
        {
            properties.Append(new Bold(), new BoldComplexScript());
        }

        if (italic)
        {
            properties.Append(new Italic(), new ItalicComplexScript());
        }

        if (underline)
        {
            properties.Append(new Underline { Val = UnderlineValues.Single });
        }

        var run = new Run(properties, new Text(text) { Space = SpaceProcessingModeValues.Preserve });
        paragraph.Append(run);
    }

    /// <summary>اندازهٔ قلم بر حسب نیم‌پوینت.</summary>
    private static int FontSizeFor(int headingLevel) => headingLevel switch
    {
        1 => HeadingOneFontSize,
        2 => HeadingTwoFontSize,
        3 => HeadingThreeFontSize,
        _ => BodyFontSize
    };

    /// <summary>وضعیت قالب‌بندی درون‌خطی هنگام پیمایش تگ‌های HTML.</summary>
    private sealed class InlineState
    {
        private readonly List<string> _tags = [];

        public bool IsBold => _tags.Exists(tag => tag is "strong" or "b");

        public bool IsItalic => _tags.Exists(tag => tag is "em" or "i");

        public bool IsUnderline => _tags.Exists(tag => tag is "u" or "a");

        public void Add(string tag)
        {
            if (tag is "strong" or "b" or "em" or "i" or "u" or "a" or "span" or "code")
            {
                _tags.Add(tag);
            }
        }

        public void Remove(string tag)
        {
            var index = _tags.LastIndexOf(tag);
            if (index >= 0)
            {
                _tags.RemoveAt(index);
            }
        }
    }
}
