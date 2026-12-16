namespace QalamAkhar.Application.Common.Exceptions;

/// <summary>منبع درخواستی یافت نشد؛ به کد ۴۰۴ نگاشت می‌شود.</summary>
public sealed class NotFoundException(string message) : Exception(message);
