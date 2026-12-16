using System.Text.RegularExpressions;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;

namespace QalamAkhar.Infrastructure.Documents;

internal static partial class PublisherBookFormatting
{
    private const string PersianFont = "IRLotus";
    private const string ArabicFont = "Taher";
    private const string QuranFont = "KFGQPC Uthman Taha Naskh";

    public static void Apply(MainDocumentPart main, Body body, string? language, string? trim, string? bodyFont, string? headingFont)
    {
        var styles = main.StyleDefinitionsPart?.Styles;
        var defaultLanguage = styles?.DocDefaults?.RunPropertiesDefault?.RunPropertiesBaseStyle?.GetFirstChild<Languages>();
        var arabic = IsArabic(language ?? defaultLanguage?.Bidi?.Value ?? defaultLanguage?.Val?.Value);
        var sourceSize = body.Elements<SectionProperties>().LastOrDefault()?.GetFirstChild<PageSize>();
        var inferredVaziri = sourceSize?.Width?.Value is uint width && sourceSize.Height?.Value is uint height
            && Math.Abs((long)width - Cm(17.5)) < 300 && Math.Abs((long)height - Cm(24.5)) < 300;
        var vaziri = trim is null ? inferredVaziri : trim.Equals("vaziri", StringComparison.OrdinalIgnoreCase);
        var font = arabic ? ArabicFont : PersianFont;
        var styleIndex = (styles?.Elements<Style>() ?? [])
            .Where(style => style.StyleId?.Value is not null)
            .GroupBy(style => style.StyleId!.Value!, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(group => group.Key, group => group.First(), StringComparer.OrdinalIgnoreCase);
        if (body.Elements<SectionProperties>().LastOrDefault() is not { } finalSection)
        {
            finalSection = body.AppendChild(new SectionProperties());
        }
        AddExplicitChapterBreaks(body, styleIndex, finalSection);
        foreach (var section in body.Descendants<SectionProperties>()) ApplyPage(section, vaziri);
        main.Document?.RemoveAllChildren<DocumentBackground>();

        foreach (var paragraph in body.Descendants<Paragraph>())
            ApplyParagraph(paragraph, styleIndex, font, arabic, vaziri, footnote: false, bodyFont, headingFont);
        if (main.FootnotesPart?.Footnotes is { } footnotes)
        {
            foreach (var paragraph in footnotes.Elements<Footnote>()
                .Where(note => (note.Id?.Value ?? 0) > 0)
                .SelectMany(note => note.Descendants<Paragraph>()))
                ApplyParagraph(paragraph, styleIndex, font, arabic, vaziri, footnote: true, bodyFont, headingFont);
            footnotes.Save();
        }
    }

    private static void AddExplicitChapterBreaks(Body body, Dictionary<string, Style> styles, SectionProperties finalSection)
    {
        foreach (var paragraph in body.Elements<Paragraph>())
        {
            var styleId = paragraph.ParagraphProperties?.ParagraphStyleId?.Val?.Value ?? "";
            var roleName = StyleKey(styleId);
            if (styles.TryGetValue(styleId, out var style) && roleName is not ("chapternumber" or "شمارهفصل"))
                roleName = StyleKey(style.StyleName?.Val?.Value ?? "");
            if (roleName is not ("chapternumber" or "شمارهفصل") || paragraph.PreviousSibling() is not Paragraph previous)
                continue;
            var properties = previous.ParagraphProperties ??= new ParagraphProperties();
            if (properties.GetFirstChild<SectionProperties>() is not null || !previous.Descendants<Text>().Any()) continue;
            var section = (SectionProperties)finalSection.CloneNode(true);
            section.SetChild(new SectionType { Val = SectionMarkValues.NextPage });
            properties.AddChild(section, true);
        }
    }

    private static void ApplyPage(SectionProperties section, bool vaziri)
    {
        section.SetChild(new PageSize { Width = (uint)Cm(vaziri ? 17.5 : 15), Height = (uint)Cm(vaziri ? 24.5 : 22.5) });
        section.SetChild(new PageMargin
        {
            Top = Cm(vaziri ? 3.5 : 3), Bottom = Cm(vaziri ? 2.5 : 2),
            Left = (uint)Cm(2.5), Right = (uint)Cm(2.5),
            Header = (uint)Cm(vaziri ? 2.5 : 2), Footer = (uint)Cm(0.5), Gutter = 0,
        });
        section.RemoveAllChildren<PageBorders>();
    }

    private static void ApplyParagraph(
        Paragraph paragraph, Dictionary<string, Style> styles, string font, bool arabic, bool vaziri, bool footnote, string? bodyFont, string? headingFont)
    {
        var properties = paragraph.ParagraphProperties ??= new ParagraphProperties();
        var styleId = properties.ParagraphStyleId?.Val?.Value ?? "";
        var styleName = styles.TryGetValue(styleId, out var style) ? style.StyleName?.Val?.Value ?? "" : "";
        var role = ResolveRole(styleId);
        if (role == Role.Body) role = ResolveRole(styleName);
        var text = string.Concat(paragraph.Descendants<Text>().Select(node => node.Text));
        var english = Latin().IsMatch(text) && !ArabicLetters().IsMatch(text);
        var profile = footnote ? (english ? Role.EnglishFootnote : Role.Footnote) : role;
        var size = profile switch
        {
            Role.Quran or Role.Formula => vaziri ? 12 : 11,
            Role.Quote or Role.References => vaziri ? 13 : 12,
            Role.EnglishFootnote => 9,
            Role.Footnote => 11,
            Role.PartNumber => vaziri ? 28 : 26,
            Role.PartTitle => vaziri ? 22 : 20,
            Role.ChapterNumber => vaziri ? 25 : 24,
            Role.Heading1 => vaziri ? 17 : 16,
            Role.Heading2 => vaziri ? 15 : 14,
            _ => vaziri ? 14 : 13,
        };
        var centered = profile is Role.PartNumber or Role.PartTitle or Role.ChapterNumber or Role.Heading1;
        var bold = profile is Role.Quran or Role.Heading1 or Role.Heading2 or Role.Heading3;
        properties.SetChild(new BiDi { Val = !english });
        properties.SetChild(new SpacingBetweenLines
        {
            Before = profile == Role.PartNumber ? "3600" : profile == Role.ChapterNumber ? "2000" : "0",
            After = "0", Line = "240", LineRule = LineSpacingRuleValues.Auto,
        });
        properties.SetChild(new Justification { Val = centered ? JustificationValues.Center
            : english ? JustificationValues.Left
            : profile == Role.Body ? JustificationValues.LowKashida : JustificationValues.Right });
        if (profile is not (Role.Footnote or Role.EnglishFootnote))
        {
            properties.SetChild(new Indentation
            {
                FirstLine = profile == Role.Body && !english ? Cm(0.6).ToString() : "0",
                Right = profile == Role.Quote ? Cm(1.5).ToString() : "0", Left = "0",
            });
        }
        properties.RemoveAllChildren<ParagraphBorders>();
        properties.RemoveAllChildren<Shading>();
        properties.RemoveAllChildren<FrameProperties>();

        var runs = paragraph.Descendants<Run>().Where(run => run.Ancestors<Paragraph>().FirstOrDefault() == paragraph).ToList();
        foreach (var run in runs)
        {
            var runProperties = run.RunProperties ??= new RunProperties();
            var explicitArabic = IsArabic(runProperties.Languages?.Bidi?.Value ?? runProperties.Languages?.Val?.Value);
            var runText = string.Concat(run.Elements<Text>().Select(node => node.Text));
            var runLatin = Latin().IsMatch(runText) && !ArabicLetters().IsMatch(runText);
            var runFont = profile switch
            {
                Role.Quran => QuranFont,
                Role.Formula or Role.Arabic => ArabicFont,
                Role.EnglishFootnote => "Times New Roman",
                Role.Heading1 or Role.Heading2 or Role.Heading3 or Role.PartNumber or Role.PartTitle or Role.ChapterNumber => explicitArabic ? ArabicFont : headingFont ?? font,
                _ => explicitArabic ? ArabicFont : bodyFont ?? font,
            };
            runProperties.SetChild(new RunFonts { Ascii = runFont, HighAnsi = runFont, ComplexScript = runFont, EastAsia = runFont });
            runProperties.SetChild(new FontSize { Val = (size * 2).ToString() });
            runProperties.SetChild(new FontSizeComplexScript { Val = (size * 2).ToString() });
            if (bold)
            {
                runProperties.SetChild(new Bold());
                runProperties.SetChild(new BoldComplexScript());
            }
            if (paragraph.Descendants<FieldChar>().Any() || run.Ancestors<SimpleField>().Any() || run.Ancestors<Hyperlink>().Any()) continue;
            foreach (var node in run.Elements<Text>())
            {
                var source = node.Text;
                if (!runLatin && !english && !source.Contains("://", StringComparison.Ordinal) && !source.Contains('@'))
                    node.Text = ConvertDigits(source, arabic || explicitArabic);
            }
        }

        var nodes = runs.SelectMany(run => run.Elements<Text>()).ToArray();
        if (nodes.Length == 0) return;
        if (profile == Role.Quran) Wrap(nodes, '﴿', '﴾');
        if (profile == Role.Formula) Wrap(nodes, '(', ')');
    }

    private static string ConvertDigits(string text, bool arabic) =>
        Digit().Replace(text, match =>
        {
            var digit = match.Value[0];
            var value = digit <= '9' ? digit - '0' : digit <= '٩' ? digit - '٠' : digit - '۰';
            return ((char)((arabic ? '٠' : '۰') + value)).ToString();
        });

    private static void Wrap(Text[] nodes, char open, char close)
    {
        var first = nodes.FirstOrDefault(node => !string.IsNullOrWhiteSpace(node.Text));
        var last = nodes.LastOrDefault(node => !string.IsNullOrWhiteSpace(node.Text));
        if (first is null || last is null) return;
        var firstOffset = first.Text.Length - first.Text.TrimStart().Length;
        if (first.Text[firstOffset] != open) first.Text = first.Text.Insert(firstOffset, open.ToString());
        var lastOffset = last.Text.TrimEnd().Length;
        if (last.Text[lastOffset - 1] != close) last.Text = last.Text.Insert(lastOffset, close.ToString());
    }

    private static bool IsArabic(string? language) => language is not null &&
        (language.Equals("ar", StringComparison.OrdinalIgnoreCase) || language.StartsWith("ar-", StringComparison.OrdinalIgnoreCase));
    private static int Cm(double value) => (int)Math.Round(value * 1440 / 2.54);

    private static void SetChild<T>(this OpenXmlCompositeElement parent, T child) where T : OpenXmlElement
    {
        parent.RemoveAllChildren<T>();
        parent.AddChild(child, true);
    }

    private static string StyleKey(string style) => Regex.Replace(style.ToLowerInvariant(), @"[\s_\-‌]", "");

    private static Role ResolveRole(string style) => StyleKey(style) switch
    {
        "heading1" or "chaptertitle" or "عنوانفصل" or "تیتر۱" => Role.Heading1,
        "heading2" or "تیتر۲" => Role.Heading2,
        "heading3" or "تیتر۳" => Role.Heading3,
        "partnumber" or "شمارهبخش" => Role.PartNumber,
        "parttitle" or "عنوانبخش" => Role.PartTitle,
        "chapternumber" or "شمارهفصل" => Role.ChapterNumber,
        "quote" or "blockquote" or "نقلقول" => Role.Quote,
        "quran" or "quranverse" or "آیاتقرآن" => Role.Quran,
        "formula" or "کلیشه" => Role.Formula,
        "arabic" or "متنعربی" => Role.Arabic,
        "bibliography" or "references" or "منابع" => Role.References,
        _ => Role.Body,
    };

    [GeneratedRegex("[A-Za-z]")] private static partial Regex Latin();
    [GeneratedRegex("[ء-غف-يپچژگکی]")] private static partial Regex ArabicLetters();
    [GeneratedRegex("[0-9٠-٩۰-۹]")] private static partial Regex Digit();

    private enum Role { Body, Quran, Formula, Arabic, Quote, Footnote, EnglishFootnote, PartNumber, PartTitle, ChapterNumber, Heading1, Heading2, Heading3, References }
}
