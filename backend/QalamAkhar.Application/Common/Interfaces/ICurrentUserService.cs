namespace QalamAkhar.Application.Common.Interfaces;

/// <summary>
/// دسترسی به کاربر جاری از زمینه HTTP؛ پیاده‌سازی در لایه Infrastructure.
/// </summary>
public interface ICurrentUserService
{
    /// <summary>شناسه کاربر احراز هویت‌شده جاری؛ در صورت نبود احراز هویت null.</summary>
    Guid? UserId { get; }
}
