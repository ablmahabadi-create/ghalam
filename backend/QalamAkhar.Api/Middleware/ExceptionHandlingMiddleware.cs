using FluentValidation;
using Microsoft.EntityFrameworkCore;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Application.Common.Models;

namespace QalamAkhar.Api.Middleware;

/// <summary>
/// مدیریت متمرکز خطاهای برنامه و نگاشت آن‌ها به پاسخ استاندارد IApiResponse.
/// کنترلرها هیچ منطق مدیریت خطایی ندارند.
/// </summary>
public sealed class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    /// <summary>ساخت میان‌افزار مدیریت خطا.</summary>
    public ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    /// <summary>پردازش درخواست و مدیریت خطاها.</summary>
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception exception)
        {
            await HandleExceptionAsync(context, exception);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (statusCode, message, errors) = MapException(exception);

        if (statusCode == StatusCodes.Status500InternalServerError)
        {
            _logger.LogError(exception, "خطای مدیریت‌نشده در پردازش درخواست {Path}", context.Request.Path);
        }

        context.Response.StatusCode = statusCode;

        var response = ApiResponse<object?>.Fail(message, errors);
        await context.Response.WriteAsJsonAsync(response);
    }

    private static (int StatusCode, string Message, IReadOnlyList<string>? Errors) MapException(Exception exception)
    {
        return exception switch
        {
            ValidationException validation => (
                StatusCodes.Status400BadRequest,
                "اعتبارسنجی ورودی ناموفق بود.",
                validation.Errors.Select(failure => failure.ErrorMessage).ToList()),

            NotFoundException notFound => (
                StatusCodes.Status404NotFound,
                notFound.Message,
                null),

            ConflictException conflict => (
                StatusCodes.Status409Conflict,
                conflict.Message,
                null),

            DbUpdateConcurrencyException => (
                StatusCodes.Status409Conflict,
                "متن در جای دیگری تغییر کرده است. متن خود را نگه دارید و نسخهٔ سرور را بررسی کنید.",
                null),

            ForbiddenAccessException forbidden => (
                StatusCodes.Status403Forbidden,
                forbidden.Message,
                null),

            UnauthorizedAccessException unauthorized => (
                StatusCodes.Status401Unauthorized,
                unauthorized.Message,
                null),

            _ => (
                StatusCodes.Status500InternalServerError,
                "خطای غیرمنتظره در سرور رخ داد.",
                null)
        };
    }
}
