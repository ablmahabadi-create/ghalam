import { NextResponse, type NextRequest } from 'next/server'
import { backendApiUrl } from '@/lib/server/backend'
import { getRefreshToken, setAuthCookies, clearAuthCookies } from '@/lib/server/auth-cookies'
import { isRequestOriginAllowed } from '@/lib/server/csrf'
import type { ApiResponse } from '@/types/api'
import type { AuthSession } from '@/types/auth'

export async function POST(request: NextRequest) {
  if (!isRequestOriginAllowed(request)) {
    return NextResponse.json(
      { success: false, message: 'منبع درخواست نامعتبر است.', data: null, errors: [] },
      { status: 403 },
    )
  }
  const refreshToken = getRefreshToken(request)
  if (!refreshToken) {
    const response = NextResponse.json(
      { success: false, message: 'نشست منقضی شده است.', data: null, errors: [] },
      { status: 401 },
    )
    clearAuthCookies(response)
    return response
  }

  const upstream = await fetch(backendApiUrl('/api/auth/refresh'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ refreshToken }),
    cache: 'no-store',
  })

  const payload = (await upstream.json()) as ApiResponse<AuthSession>
  if (!upstream.ok || !payload.success || !payload.data) {
    const response = NextResponse.json(payload, { status: upstream.status })
    clearAuthCookies(response)
    return response
  }

  const response = NextResponse.json(
    { success: true, message: payload.message, data: null, errors: [] },
    { status: upstream.status },
  )

  setAuthCookies(response, payload.data)
  return response
}
