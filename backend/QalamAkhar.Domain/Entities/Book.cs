using QalamAkhar.Domain.Common;
using QalamAkhar.Domain.Enums;

namespace QalamAkhar.Domain.Entities;

/// <summary>A book uploaded by a user; the top-level unit of editorial work.</summary>
public sealed class Book : SoftDeletableEntity
{
    /// <summary>عنوان کتاب.</summary>
    public string Title { get; set; } = string.Empty;

    /// <summary>نویسنده کتاب.</summary>
    public string? Author { get; set; }

    /// <summary>شناسهٔ ناشر مربوطه (اختیاری).</summary>
    public Guid? PublisherId { get; set; }

    /// <summary>شناسهٔ مالک کتاب.</summary>
    public Guid OwnerUserId { get; set; }

    /// <summary>وضعیت کتاب (آپلود شده، در پردازش، آماده، شکست).</summary>
    public BookStatus Status { get; set; } = BookStatus.Uploaded;

    /// <summary>نام فایل اصلی بارگذاری‌شده.</summary>
    public string? OriginalFileName { get; set; }

    /// <summary>کلید ذخیره فایل اصلی (نسبی، مثل books/{bookId}/original.docx).</summary>
    public string? OriginalFileKey { get; set; }

    /// <summary>تعداد کل بخش‌های کتاب.</summary>
    public int TotalChunks { get; set; }

    /// <summary>تعداد بخش‌های پردازش‌شده.</summary>
    public int ProcessedChunks { get; set; }

    /// <summary>آخرین بخش در حال ویرایش توسط کاربر.</summary>
    public int LastEditedChunkIndex { get; set; }

    /// <summary>پیام خطای پردازش (در صورت وجود).</summary>
    public string? ErrorMessage { get; set; }

    /// <summary>آخرین آفست مکان‌نما در متن.</summary>
    public int EditorCursorOffset { get; set; }

    /// <summary>آخرین نسبت پیمایش عمودی صفحه (۰ تا ۱).</summary>
    public double EditorScrollRatio { get; set; }

    /// <summary>آخرین splitting که کاربر باز کرده است.</summary>
    public Guid? LastOpenedChapterId { get; set; }

    /// <summary>آخرین زمان بازکردن کتاب توسط کاربر.</summary>
    public DateTime? LastOpenedAtUtc { get; set; }

    /// <summary>JSON تنظیمات شیوه‌نامهٔ کتاب.</summary>
    public string? StyleGuideJson { get; set; }

    /// <summary>شناسهٔ بازبینی فعلی شیوه‌نامه؛ توکن هم‌زمانی به‌روزرسانی.</summary>
    public Guid StyleGuideRevision { get; set; } = Guid.NewGuid();

    /// <summary>فصل‌های کتاب.</summary>
    public ICollection<Chapter> Chapters { get; set; } = new List<Chapter>();
}