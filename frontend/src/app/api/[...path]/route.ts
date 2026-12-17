import { NextResponse, type NextRequest } from 'next/server'
import { backendApiUrl } from '@/lib/server/backend'
import { getAccessToken } from '@/lib/server/auth-cookies'
import { isRequestOriginAllowed } from '@/lib/server/csrf'

type Context = { params: Promise<{ path: string[] }> }
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function rejectForeignOrigin(): NextResponse {
  return NextResponse.json(
    { success: false, message: 'منبع درخواست نامعتبر است.', data: null, errors: [] },
    { status: 403 },
  )
}

async function proxy(request: NextRequest, context: Context) {
  if (BODY_METHODS.has(request.method) && !isRequestOriginAllowed(request)) {
    return rejectForeignOrigin()
  }
  const { path } = await context.params
  const token = getAccessToken(request)
  const headers = new Headers()
  const ct = request.headers.get('content-type')
  const accept = request.headers.get('accept')
  if (ct) headers.set('content-type', ct)
  if (accept) headers.set('accept', accept)
  if (token) headers.set('authorization', `Bearer ${token}`)
  const body = BODY_METHODS.has(request.method) ? await request.arrayBuffer() : undefined
  const upstream = await fetch(backendApiUrl(`/api/${path.join('/')}`, request.nextUrl.search), {
    method: request.method,
    headers,
    body,
    cache: 'no-store',
  })
  const out = new Headers()
  for (const key of ['content-type', 'content-disposition']) {
    const value = upstream.headers.get(key)
    if (value) out.set(key, value)
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers: out })
}

export const GET = proxy
export const POST = proxy
export const PUT = proxy
export const PATCH = proxy
export const DELETE = proxy
