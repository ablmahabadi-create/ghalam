import type { NextRequest } from 'next/server'

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function hostOf(url: string | null): string | null {
  if (!url) return null
  try {
    return new URL(url).host.toLowerCase()
  } catch {
    return null
  }
}

/**
 * محافظت CSRF برای درخواست‌های تغییردهندهٔ کوکی‌محور:
 * مبدأ (Origin) یا در نبود آن Referer باید با میزبان همان سایت برابر باشد.
 */
export function isMutationAllowed(
  method: string,
  origin: string | null,
  referer: string | null,
  host: string | null,
): boolean {
  if (!MUTATING_METHODS.has(method.toUpperCase())) return true
  if (!host) return false

  const expected = host.toLowerCase()
  const originHost = hostOf(origin)
  if (originHost) return originHost === expected

  const refererHost = hostOf(referer)
  if (refererHost) return refererHost === expected

  return false
}

/** بررسی مبدأ درخواست Next.js؛ برای همه مسیرهای تغییردهندهٔ BFF استفاده می‌شود. */
export function isRequestOriginAllowed(request: Pick<NextRequest, 'method' | 'headers'>): boolean {
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  return isMutationAllowed(
    request.method,
    request.headers.get('origin'),
    request.headers.get('referer'),
    host,
  )
}
