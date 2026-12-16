using FluentValidation;
using QalamAkhar.Application.Features.Menus.DTOs;

namespace QalamAkhar.Application.Features.Menus.Validators;

/// <summary>اعتبارسنجی ایجاد منو.</summary>
public sealed class CreateMenuItemRequestValidator : AbstractValidator<CreateMenuItemRequest>
{
    public CreateMenuItemRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .MaximumLength(100);

        RuleFor(x => x.Path)
            .NotEmpty()
            .MaximumLength(256)
            .Must(path => path.TrimStart().StartsWith('/'))
            .WithMessage("مسیر منو باید با / آغاز شود.");

        RuleFor(x => x.Icon)
            .MaximumLength(64);

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0);

        RuleFor(x => x.RequiredPermission)
            .MaximumLength(128);
    }
}

/// <summary>اعتبارسنجی ویرایش منو.</summary>
public sealed class UpdateMenuItemRequestValidator : AbstractValidator<UpdateMenuItemRequest>
{
    public UpdateMenuItemRequestValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty()
            .MaximumLength(100);

        RuleFor(x => x.Path)
            .NotEmpty()
            .MaximumLength(256)
            .Must(path => path.TrimStart().StartsWith('/'))
            .WithMessage("مسیر منو باید با / آغاز شود.");

        RuleFor(x => x.Icon)
            .MaximumLength(64);

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0);

        RuleFor(x => x.RequiredPermission)
            .MaximumLength(128);
    }
}

/// <summary>اعتبارسنجی جایگزینی منوهای نقش.</summary>
public sealed class ReplaceRoleMenusRequestValidator : AbstractValidator<ReplaceRoleMenusRequest>
{
    public ReplaceRoleMenusRequestValidator()
    {
        RuleFor(x => x.MenuItemIds)
            .NotNull();

        RuleForEach(x => x.MenuItemIds)
            .NotEmpty();
    }
}
