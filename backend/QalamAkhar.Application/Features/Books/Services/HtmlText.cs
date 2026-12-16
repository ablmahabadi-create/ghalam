using System.Text.RegularExpressions;

namespace QalamAkhar.Application.Features.Books.Services;

/// <summary>چاپ‌های کمکی برای تبدیل بین HTML و متن ساده.</summary>
public static class HtmlText
{
    /// <summary>HTML را به متن ساده تبدیل می‌کند.</summary>
    public static string ToPlainText(string html)
    {
        if (string.IsNullOrEmpty(html))
            return string.Empty;
        var text = Regex.Replace(html, "<[^>]*>", " ");
        return Regex.Replace(text, @"\s+", " ").Trim();
    }

    /// <summary>متن ساده را به HTML پلتفرم (یک پاراگراف) تبدیل می‌کند.</summary>
    public static string FromPlainText(string text) =>
        string.IsNullOrEmpty(text) ? string.Empty : $"<p>{text}</p>";

    /// <summary>HTML را به متن پاراگراف‌دره با جداساز خط جدید تبدیل می‌کند.</summary>
    public static string ToParagraphSeparatedPlainText(string html)
    {
        if (string.IsNullOrEmpty(html))
            return string.Empty;
        var paragraphs = Regex.Split(html, @"</p\s*>|<br\s*/?>|<div[^>]*>|</div>", RegexOptions.IgnoreCase);
        var lines = paragraphs
            .Select(p => Regex.Replace(p, "<[^>]*>", " "))
            .Select(p => Regex.Replace(p, @"\s+", " ").Trim())
            .Where(p => p.Length > 0)
            .ToList();
        return string.Join("\n\n", lines);
    }
}