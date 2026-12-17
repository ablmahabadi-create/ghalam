using FluentValidation;
using QalamAkhar.Application.Features.Admin.DTOs;

namespace QalamAkhar.Application.Features.Admin.Validators;

/// <summary>اعتبارسنجی ایجاد نقش.</summary>
public sealed class CreateRoleRequestValidator : AbstractValidator<CreateRoleRequest>
{
    public CreateRoleRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(64);

        RuleFor(x => x.Description)
            .MaximumLength(500);
    }
}

/// <summary>اعتبارسنجی ویرایش نقش.</summary>
public sealed class UpdateRoleRequestValidator : AbstractValidator<UpdateRoleRequest>
{
    public UpdateRoleRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty()
            .MaximumLength(64)
            .When(x => x.Name is not null);

        RuleFor(x => x.Description)
            .MaximumLength(500)
            .When(x => x.Description is not null);
    }
}

/// <summary>اعتبارسنجی جایگزینی مجوزهای نقش.</summary>
public sealed class ReplaceRolePermissionsRequestValidator : AbstractValidator<ReplaceRolePermissionsRequest>
{
    public ReplaceRolePermissionsRequestValidator()
    {
        RuleFor(x => x.PermissionIds)
            .NotNull();

        RuleForEach(x => x.PermissionIds)
            .NotEmpty();
    }
}

/// <summary>اعتبارسنجی ویرایش کاربر.</summary>
public sealed class UpdateUserRequestValidator : AbstractValidator<UpdateUserRequest>
{
    public UpdateUserRequestValidator()
    {
        RuleFor(x => x.Username)
            .NotEmpty()
            .MaximumLength(64)
            .Matches("^[a-zA-Z0-9_.-]+$")
            .WithMessage("نام کاربری تنها می‌تواند شامل حروف لاتین، عدد، نقطه، زیرخط و خط تیره باشد.")
            .When(x => x.Username is not null);

        RuleFor(x => x.Email)
            .NotEmpty()
            .MaximumLength(256)
            .EmailAddress()
            .When(x => x.Email is not null);

        RuleFor(x => x.FullName)
            .NotEmpty()
            .MaximumLength(200)
            .When(x => x.FullName is not null);
    }
}

/// <summary>اعتبارسنجی ایجاد کاربر.</summary>
public sealed class CreateUserRequestValidator : AbstractValidator<CreateUserRequest>
{
    public CreateUserRequestValidator()
    {
        RuleFor(x => x.Username)
            .NotEmpty()
            .MaximumLength(64)
            .Matches("^[a-zA-Z0-9_.-]+$")
            .WithMessage("نام کاربری تنها می‌تواند شامل حروف لاتین، عدد، نقطه، زیرخط و خط تیره باشد.");

        RuleFor(x => x.Email)
            .NotEmpty()
            .MaximumLength(256)
            .EmailAddress();

        RuleFor(x => x.Password)
            .NotEmpty()
            .MinimumLength(8)
            .Matches("[A-Z]")
            .WithMessage("رمز عبور باید حداقل یک حرف بزرگ لاتین داشته باشد.")
            .Matches("[a-z]")
            .WithMessage("رمز عبور باید حداقل یک حرف کوچک لاتین داشته باشد.")
            .Matches("[0-9]")
            .WithMessage("رمز عبور باید حداقل یک رقم داشته باشد.");

        RuleFor(x => x.FullName)
            .NotEmpty()
            .MaximumLength(200);

        RuleForEach(x => x.RoleIds)
            .NotEmpty();
    }
}

/// <summary>اعتبارسنجی تغییر وضعیت کاربر.</summary>
public sealed class UpdateUserStatusRequestValidator : AbstractValidator<UpdateUserStatusRequest>
{
    public UpdateUserStatusRequestValidator()
    {
        // مقدار IsActive از نوع bool است و تنها وجود درخواست بررسی می‌شود.
    }
}

/// <summary>اعتبارسنجی جایگزینی نقش‌های کاربر.</summary>
public sealed class ReplaceUserRolesRequestValidator : AbstractValidator<ReplaceUserRolesRequest>
{
    public ReplaceUserRolesRequestValidator()
    {
        RuleFor(x => x.RoleIds)
            .NotNull();

        RuleForEach(x => x.RoleIds)
            .NotEmpty();
    }
}
