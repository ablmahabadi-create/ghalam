using System.IO.Compression;
using FluentValidation;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Infrastructure.Documents;

namespace QalamAkhar.Tests.Features.Books;

[TestClass]
public sealed class DocxPackageSafetyTests
{
    private static MemoryStream Zip(Action<ZipArchive> populate)
    {
        var stream = new MemoryStream();
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, leaveOpen: true))
            populate(archive);
        stream.Position = 0;
        return stream;
    }

    [TestMethod]
    public void HighlyCompressedEntryIsRejectedBeforeChunkingOrExport()
    {
        using var input = Zip(archive =>
        {
            using var entry = archive.CreateEntry("word/document.xml", CompressionLevel.Fastest).Open();
            var bytes = new byte[64 * 1024];
            for (var i = 0; i < 1024; i++) entry.Write(bytes);
            entry.WriteByte(0); // 64 MiB + one byte, compressed to a small ZIP.
        });
        Assert.IsTrue(input.Length < 2 * 1024 * 1024);
        Assert.ThrowsException<ValidationException>(() => new DocxBookChunker().Chunk(input));
        Assert.AreEqual(0L, input.Position);
        Assert.ThrowsException<ValidationException>(() => new DocxBookExporter().Export(input, []));
        Assert.AreEqual(0L, input.Position);
    }

    [TestMethod]
    public void TooManyEntriesAndDuplicateNamesAreRejected()
    {
        using var many = Zip(archive =>
        {
            for (var i = 0; i < 2049; i++) archive.CreateEntry($"parts/{i}.xml");
        });
        Assert.ThrowsException<ValidationException>(() => DocxPackageSafety.Validate(many));

        using var duplicate = Zip(archive =>
        {
            archive.CreateEntry("word/document.xml");
            archive.CreateEntry("WORD/DOCUMENT.XML");
        });
        Assert.ThrowsException<ValidationException>(() => DocxPackageSafety.Validate(duplicate));
    }

    [TestMethod]
    public void InvalidZipIsRejectedAndPositionIsRestored()
    {
        using var input = new MemoryStream([1, 2, 3, 4]);
        input.Position = 1;
        Assert.ThrowsException<ValidationException>(() => DocxPackageSafety.Validate(input));
        Assert.AreEqual(1L, input.Position);
    }
}
