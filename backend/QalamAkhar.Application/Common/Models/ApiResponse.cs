namespace QalamAkhar.Application.Common.Models;

/// <summary>
/// قرارداد یکسان پاسخ همه نقاط پایانی Api.
/// </summary>
public interface IApiResponse<T>
{
    /// <summary>آیا عملیات با موفقیت انجام شده است.</summary>
    bool Success { get; init; }

    /// <summary>داده بازگشتی عملیات.</summary>
    T? Data { get; init; }

    /// <summary>پیام بازگشتی برای کاربر.</summary>
    string? Message { get; init; }

    /// <summary>فهرست خطاهای اعتبارسنجی یا پردازشی.</summary>
    IReadOnlyList<string>? Errors { get; init; }
}

/// <summary>
/// پیاده‌سازی استاندارد <see cref="IApiResponse{T}"/>.
/// </summary>
public sealed class ApiResponse<T> : IApiResponse<T>
{
    /// <inheritdoc />
    public bool Success { get; init; }

    /// <inheritdoc />
    public T? Data { get; init; }

    /// <inheritdoc />
    public string? Message { get; init; }

    /// <inheritdoc />
    public IReadOnlyList<string>? Errors { get; init; }

    /// <summary>ساخت پاسخ موفق.</summary>
    public static ApiResponse<T> Ok(T? data, string? message = null) =>
        new() { Success = true, Data = data, Message = message };

    /// <summary>ساخت پاسخ ناموفق.</summary>
    public static ApiResponse<T> Fail(string? message = null, IReadOnlyList<string>? errors = null) =>
        new() { Success = false, Message = message, Errors = errors };
}
