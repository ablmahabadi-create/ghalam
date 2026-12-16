using FluentValidation;
using QalamAkhar.Application.Features.Books.DTOs;

namespace QalamAkhar.Application.Features.Books.Validators;

/// <summary>اعتبارسنجی درخواست ثبت پیشرفت ویرایش کتاب.</summary>
public sealed class UpdateProgressRequestValidator : AbstractValidator<UpdateProgressRequest>
{
    /// <summary>قواعد اعتبارسنجی.</summary>
    public UpdateProgressRequestValidator()
    {
        RuleFor(x => x.LastEditedChunkIndex)
            .GreaterThanOrEqualTo(0)
            .WithMessage("شمارهٔ چانک نمی‌تواند منفی باشد.");
    }
}


/// <summary>اعتبارسنجی نقطهٔ ادامهٔ کار در ویرایشگر.</summary>
public sealed class UpdateEditorPositionRequestValidator : AbstractValidator<UpdateEditorPositionRequest>
{
    /// <summary>قواعد اعتبارسنجی.</summary>
    public UpdateEditorPositionRequestValidator()
    {
        RuleFor(x => x.ChunkIndex)
            .GreaterThanOrEqualTo(0)
            .WithMessage("شمارهٔ بخش نمی‌تواند منفی باشد.");
        RuleFor(x => x)
            .Must(position => position.ChunkIndex.HasValue != position.ChapterId.HasValue)
            .WithMessage("شناسهٔ فصل یا شمارهٔ بخش را وارد کنید.");
        RuleFor(x => x.CursorOffset)
            .InclusiveBetween(0, 2_000_000)
            .WithMessage("جای مکان‌نما معتبر نیست.");
        RuleFor(x => x.ScrollRatio)
            .InclusiveBetween(0, 1)
            .WithMessage("نسبت پیمایش صفحه معتبر نیست.");
    }
}
