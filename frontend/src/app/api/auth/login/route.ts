import { NextResponse, type NextRequest } from 'next/server'
import { backendApiUrl } from '@/lib/server/backend'
import { setAuthCookies } from '@/lib/server/auth-cookies'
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
  const credentials = await request.json()

  const upstream = await fetch(backendApiUrl('/api/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(credentials),
    cache: 'no-store',
  })

  const payload = (await upstream.json()) as ApiResponse<AuthSession>
  if (!upstream.ok || !payload.success || !payload.data) {
    return NextResponse.json(payload, { status: upstream.status })
  }

  const response = NextResponse.json(
    {
      success: true,
      message: payload.message,
      data: payload.data.user,
      errors: payload.errors ?? [],
    },
    { status: upstream.status },
  )

  setAuthCookies(response, payload.data)
  return response
}
