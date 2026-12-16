using FluentValidation;
using Microsoft.Extensions.Hosting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Storage;

/// <summary>
/// ذخیرهٔ محلی فایل اصلی docx کتاب‌ها زیر «App_Data/books» در ریشهٔ محتوا؛
/// فایل با شناسهٔ کتاب نام‌گذاری می‌شود و عیناً و بدون تغییر نگه داشته می‌شود.
/// </summary>
public sealed class LocalBookFileStorage : IBookFileStorage
{
    private readonly string _root;

    public LocalBookFileStorage(IHostEnvironment environment)
    {
        _root = Path.GetFullPath(Path.Combine(environment.ContentRootPath, "App_Data", "books"));
    }

    /// <inheritdoc />
    public string Save(Guid bookId, string fileName, Stream content, CancellationToken cancellationToken = default)
    {
        Directory.CreateDirectory(_root);

        var extension = Path.GetExtension(fileName);
        if (string.IsNullOrWhiteSpace(extension) || !extension.Equals(".docx", StringComparison.OrdinalIgnoreCase))
        {
            throw new ValidationException("فقط فایل docx پشتیبانی می‌شود.");
        }

        var path = Path.Combine(_root, $"{bookId}{extension.ToLowerInvariant()}");

        cancellationToken.ThrowIfCancellationRequested();
        // Never overwrite an existing book, even if a duplicate identifier is supplied.
        using var target = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        try
        {
            var buffer = new byte[64 * 1024];
            long total = 0;
            int count;
            while ((count = content.Read(buffer, 0, buffer.Length)) > 0)
            {
                cancellationToken.ThrowIfCancellationRequested();
                if (count > BookUploadLimits.MaxBytes - total)
                    throw new ValidationException("حجم فایل کتاب باید حداکثر ۱۰۰ مگابایت باشد.");
                target.Write(buffer, 0, count);
                total += count;
            }
            cancellationToken.ThrowIfCancellationRequested();
            return path;
        }
        catch
        {
            target.Dispose();
            try { File.Delete(path); } catch (IOException) { }
            throw;
        }
    }

    private string RequireSafePath(string storedPath)
    {
        try
        {
            var full = Path.GetFullPath(storedPath);
            var comparison = OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal;
            if (!string.Equals(Path.GetDirectoryName(full), _root, comparison) ||
                !string.Equals(Path.GetExtension(full), ".docx", StringComparison.OrdinalIgnoreCase) ||
                !Guid.TryParseExact(Path.GetFileNameWithoutExtension(full), "D", out _))
                throw new NotFoundException("فایل اصلی کتاب یافت نشد.");
            if (File.Exists(full) && (File.GetAttributes(full) & FileAttributes.ReparsePoint) != 0)
                throw new NotFoundException("فایل اصلی کتاب یافت نشد.");
            return full;
        }
        catch (Exception exception) when (exception is ArgumentException or NotSupportedException or PathTooLongException)
        {
            throw new NotFoundException("فایل اصلی کتاب یافت نشد.");
        }
    }

    /// <inheritdoc />
    public Stream Open(string storedPath)
    {
        var path = RequireSafePath(storedPath);
        if (!File.Exists(path))
            throw new NotFoundException("فایل اصلی کتاب یافت نشد.");
        return File.OpenRead(path);
    }

    /// <inheritdoc />
    public void Delete(string storedPath)
    {
        var path = RequireSafePath(storedPath);
        try
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
        catch (IOException)
        {
            // حذف فایل حیاتی نیست؛ خطای قفل فایل نادیده گرفته می‌شود.
        }
    }
}
