import { NextResponse, type NextRequest } from 'next/server'
import { backendApiUrl } from '@/lib/server/backend'
import { getRefreshToken, clearAuthCookies } from '@/lib/server/auth-cookies'
import { isRequestOriginAllowed } from '@/lib/server/csrf'

export async function POST(request: NextRequest) {
  if (!isRequestOriginAllowed(request)) {
    return NextResponse.json(
      { success: false, message: 'منبع درخواست نامعتبر است.', data: null, errors: [] },
      { status: 403 },
    )
  }
  const refreshToken = getRefreshToken(request)

  if (refreshToken) {
    try {
      await fetch(backendApiUrl('/api/auth/logout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ refreshToken }),
        cache: 'no-store',
      })
    } catch {
      // خروج محلی در هر حالتی انجام می‌شود.
    }
  }

  const response = NextResponse.json({ success: true, data: null, errors: [] })
  clearAuthCookies(response)
  return response
}
