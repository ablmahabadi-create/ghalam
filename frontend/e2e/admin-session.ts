import type { APIRequestContext } from '@playwright/test'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

export interface AdminSession {
  accessToken: string
  refreshToken: string
  user: { mustChangePassword: boolean }
}

export async function loginAdmin(request: APIRequestContext, api = 'http://127.0.0.1:5000'): Promise<AdminSession> {
  const passwordFile = process.env.ADMIN_SEED_PASSWORD_FILE
  let password = passwordFile && existsSync(passwordFile)
    ? readFileSync(passwordFile, 'utf8').trim()
    : process.env.ADMIN_SEED_PASSWORD
  if (!password) throw new Error('ADMIN_SEED_PASSWORD must be set for real API tests')

  const response = await request.post(`${api}/api/auth/login`, {
    data: { usernameOrEmail: 'admin', password },
  })
  if (!response.ok()) throw new Error(`Admin login failed: ${response.status()}`)
  const session = (await response.json()).data as AdminSession

  if (session.user.mustChangePassword) {
    const newPassword = `${password}Changed!42`
    const changed = await request.post(`${api}/api/auth/change-password`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
      data: { currentPassword: password, newPassword },
    })
    if (!changed.ok()) throw new Error(`Initial password change failed: ${changed.status()}`)
    password = newPassword
    process.env.ADMIN_SEED_PASSWORD = password
    if (passwordFile) writeFileSync(passwordFile, password, { mode: 0o600 })

    // تغییر رمز نشست قبلی را باطل می‌کند؛ ورود مجدد با رمز جدید لازم است.
    const relogin = await request.post(`${api}/api/auth/login`, {
      data: { usernameOrEmail: 'admin', password },
    })
    if (!relogin.ok()) throw new Error(`Admin relogin failed: ${relogin.status()}`)
    const fresh = (await relogin.json()).data as AdminSession
    fresh.user.mustChangePassword = false
    return fresh
  }

  return session
}
