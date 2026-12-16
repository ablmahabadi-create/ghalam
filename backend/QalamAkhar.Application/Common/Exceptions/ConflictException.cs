namespace QalamAkhar.Application.Common.Exceptions;

/// <summary>تداخل با وضعیت فعلی منبع (مانند نام تکراری)؛ به کد ۴۰۹ نگاشت می‌شود.</summary>
public sealed class ConflictException(string message) : Exception(message);
