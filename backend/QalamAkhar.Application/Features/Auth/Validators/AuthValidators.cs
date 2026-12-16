using FluentValidation;
using QalamAkhar.Application.Features.Auth.DTOs;

namespace QalamAkhar.Application.Features.Auth.Validators;

/// <summary>اعتبارسنجی درخواست ورود.</summary>
public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.UsernameOrEmail)
            .NotEmpty()
            .MaximumLength(256);

        RuleFor(x => x.Password)
            .NotEmpty()
            .MinimumLength(8);
    }
}

/// <summary>اعتبارسنجی درخواست تمدید نشست.</summary>
public sealed class RefreshTokenRequestValidator : AbstractValidator<RefreshTokenRequest>
{
    public RefreshTokenRequestValidator()
    {
        RuleFor(x => x.RefreshToken)
            .NotEmpty()
            .MinimumLength(20);
    }
}

/// <summary>اعتبارسنجی درخواست خروج.</summary>
public sealed class LogoutRequestValidator : AbstractValidator<LogoutRequest>
{
    public LogoutRequestValidator()
    {
        RuleFor(x => x.RefreshToken)
            .NotEmpty()
            .MinimumLength(20);
    }
}
