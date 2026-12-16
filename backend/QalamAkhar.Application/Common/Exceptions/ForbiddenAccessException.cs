namespace QalamAkhar.Application.Common.Exceptions;

/// <summary>کاربر احراز هویت شده اما مجوز لازم را ندارد؛ به کد ۴۰۳ نگاشت می‌شود.</summary>
public sealed class ForbiddenAccessException() : Exception("شما به این منبع دسترسی ندارید.");
