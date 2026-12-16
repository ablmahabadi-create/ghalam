import { NextResponse, type NextRequest } from 'next/server'
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '@/lib/constants'
import type { AuthSession } from '@/types/auth'

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

function secureCookie(): boolean {
  return true
}

export function getAccessToken(request: NextRequest): string | undefined {
  return request.cookies.get(ACCESS_TOKEN_KEY)?.value
}

export function getRefreshToken(request: NextRequest): string | undefined {
  return request.cookies.get(REFRESH_TOKEN_KEY)?.value
}

export function setAuthCookies(response: NextResponse, session: AuthSession): void {
  const common = {
    httpOnly: true,
    secure: secureCookie(),
    sameSite: 'strict' as const,
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  }
  response.cookies.set(ACCESS_TOKEN_KEY, session.accessToken, common)
  response.cookies.set(REFRESH_TOKEN_KEY, session.refreshToken, common)
}

export function clearAuthCookies(response: NextResponse): void {
  const common = {
    httpOnly: true,
    secure: secureCookie(),
    sameSite: 'strict' as const,
    path: '/',
    maxAge: 0,
  }
  response.cookies.set(ACCESS_TOKEN_KEY, '', common)
  response.cookies.set(REFRESH_TOKEN_KEY, '', common)
}
