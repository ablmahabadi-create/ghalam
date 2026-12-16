using System.IO.Compression;
using FluentValidation;
using FluentValidation.Results;
using QalamAkhar.Application.Features.Books.Processing;

namespace QalamAkhar.Infrastructure.Documents;

/// <summary>
/// Bounds ZIP expansion before Open XML reads an original book. This is not a
/// complete validator for hostile Office documents or a substitute for isolation.
/// </summary>
public static class DocxPackageSafety
{
    private const int MaxEntries = 2048;
    private const long MaxEntryBytes = 64L * 1024 * 1024;
    private const long MaxExpandedBytes = 256L * 1024 * 1024;
    private const string Error = "فایل Word نامعتبر است یا اندازهٔ محتویات بازشدهٔ آن از حد مجاز بیشتر است.";

    private static ValidationException Reject() => new([new ValidationFailure("file", Error)]);

    public static void Validate(Stream input)
    {
        if (!input.CanRead || !input.CanSeek)
            throw Reject();

        var originalPosition = input.Position;
        try
        {
            if (input.Length <= 0 || input.Length > BookUploadLimits.MaxBytes)
                throw Reject();
            input.Position = 0;
            using var archive = new ZipArchive(input, ZipArchiveMode.Read, leaveOpen: true);
            if (archive.Entries.Count == 0 || archive.Entries.Count > MaxEntries)
                throw Reject();

            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            long total = 0;
            var buffer = new byte[64 * 1024];
            foreach (var entry in archive.Entries)
            {
                if (!names.Add(entry.FullName) || entry.Length > MaxEntryBytes || entry.Length > MaxExpandedBytes - total)
                    throw Reject();

                // Do not rely only on attacker-controlled ZIP directory lengths.
                using var content = entry.Open();
                long entryBytes = 0;
                int read;
                while ((read = content.Read(buffer, 0, buffer.Length)) > 0)
                {
                    entryBytes += read;
                    if (entryBytes > MaxEntryBytes || read > MaxExpandedBytes - total)
                        throw Reject();
                    total += read;
                }
                if (entryBytes != entry.Length)
                    throw Reject();
            }
        }
        catch (Exception exception) when (exception is InvalidDataException or IOException or NotSupportedException)
        {
            throw Reject();
        }
        finally
        {
            input.Position = originalPosition;
        }
    }
}
