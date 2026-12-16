using System.Text.RegularExpressions;
using DNTPersianUtils.Core;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// نرمال‌سازی متن فارسی با DNTPersianUtils.Core برای متادیتای نمایشی:
/// اصلاح ي/ك، نیم‌فاصله، اعراب، خط تیره و فاصله‌های تکراری در عنوان فصل‌ها.
/// </summary>
public sealed partial class PersianTextNormalizer : IPersianTextNormalizer
{
    private const PersianNormalizers Options =
        PersianNormalizers.ApplyPersianYeKe |
        PersianNormalizers.ApplyHalfSpaceRule |
        PersianNormalizers.CleanupExtraMarks |
        PersianNormalizers.RemoveDiacritics |
        PersianNormalizers.FixDashes;

    /// <inheritdoc />
    public string NormalizeTitle(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return string.Empty;
        }

        var normalized = PersianNormalizerUtils.NormalizePersianText(text, Options);
        return WhitespaceRegex().Replace(normalized, " ").Trim();
    }

    // عنوان فصل باید تک‌خطی و بدون فاصلهٔ تکراری باشد.
    [GeneratedRegex(@"\s+", RegexOptions.CultureInvariant)]
    private static partial Regex WhitespaceRegex();
}
