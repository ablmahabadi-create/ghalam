using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace QalamAkhar.Api.Controllers;

/// <summary>تولید PDF سمت سرور برای پیش‌نمایش چاپ کتاب.</summary>
[ApiController]
[Route("api/print")]
public class PrintController : ControllerBase
{
    private readonly IWebHostEnvironment _env;

    public PrintController(IWebHostEnvironment env)
    {
        _env = env;
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public sealed record PrintPdfRequest(string Title, string Html, double WidthMm, double HeightMm, double FontSizePt, double LineHeight);

    [HttpPost("pdf")]
    [Authorize]
    public IActionResult Pdf([FromBody] PrintPdfRequest request)
    {
        var fontPath = Path.Combine(_env.ContentRootPath, "Resources", "Vazirmatn-Regular.ttf");
        if (System.IO.File.Exists(fontPath))
        {
            QuestPDF.Drawing.FontManager.RegisterFontFromFile(fontPath);
        }

        // استخراج متن ساده از HTML (پاراگراف‌ها).
        var text = System.Text.RegularExpressions.Regex.Replace(request.Html ?? string.Empty, "<[^>]+>", " ");
        text = System.Net.WebUtility.HtmlDecode(text);
        var paragraphs = text.Split(new[] { "\n", "\r" }, StringSplitOptions.RemoveEmptyEntries)
            .Select(p => p.Trim())
            .Where(p => !string.IsNullOrWhiteSpace(p))
            .ToList();
        if (paragraphs.Count == 0) paragraphs.Add(request.Title ?? "سند");

        var width = (float)(request.WidthMm > 0 ? request.WidthMm : 145);
        var height = (float)(request.HeightMm > 0 ? request.HeightMm : 215);
        var fontSize = (float)(request.FontSizePt > 0 ? request.FontSizePt : 11);

        var document = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(width, height, Unit.Millimetre);
                page.Margin(20, Unit.Millimetre);
                page.DefaultTextStyle(x => x.FontFamily("Vazirmatn").FontSize(fontSize).LineHeight((float)(request.LineHeight > 0 ? request.LineHeight : 1.95f)));

                page.Content().Column(col =>
                {
                    if (!string.IsNullOrWhiteSpace(request.Title))
                    {
                        col.Item().Text(request.Title).FontSize(fontSize * 1.6f).Bold().AlignCenter();
                        col.Item().PaddingBottom(6);
                    }
                    foreach (var p in paragraphs)
                    {
                        col.Item().Text(p).Justify();
                        col.Item().PaddingBottom(4);
                    }
                });
            });
        });

        using var ms = new MemoryStream();
        document.GeneratePdf(ms);
        ms.Position = 0;
        return File(ms.ToArray(), "application/pdf", $"{request.Title ?? "document"}.pdf");
    }
}
