/**
 * توکن‌های نشست از این فاز در کوکی HttpOnly سمت سرور نگه‌داری می‌شوند.
 * JavaScript عمداً به accessToken و refreshToken دسترسی ندارد.
 * این فایل فقط برای سازگاری با importهای قدیمی باقی مانده است.
 */

export function setTokens(_accessToken: string, _refreshToken: string): void {
  // no-op: توکن‌ها در route handler ورود داخل کوکی HttpOnly ذخیره می‌شوند.
}

export function setAccessToken(_accessToken: string): void {
  // no-op
}

export function getAccessToken(): string | null {
  return null
}

export function getRefreshToken(): string | null {
  return null
}

export function clearTokens(): void {
  // no-op: خروج از نشست از مسیر /api/auth/logout کوکی‌ها را پاک می‌کند.
}
