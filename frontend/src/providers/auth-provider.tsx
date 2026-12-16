'use client'

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { fetchCurrentUser, loginRequest, logoutRequest } from '@/lib/api/auth'
import {
  hasAnyPermission as checkAnyPermission,
  hasAnyRole as checkAnyRole,
  hasPermission as checkPermission,
  hasRole as checkRole,
} from '@/lib/auth/permissions'
import { ROUTES } from '@/lib/constants'
import type { AuthUser } from '@/types/auth'

export interface AuthContextValue {
  user: AuthUser | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (usernameOrEmail: string, password: string) => Promise<AuthUser>
  logout: () => Promise<void>
  refreshUser: () => Promise<AuthUser | null>
  hasPermission: (permission: string) => boolean
  hasAnyPermission: (permissions: readonly string[]) => boolean
  hasRole: (role: string) => boolean
  hasAnyRole: (roles: readonly string[]) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * تأمین‌کننده وضعیت احراز هویت: بازیابی نشست، ورود، خروج و بررسی مجوزها.
 * تنها منبع حقیقت برای وضعیت کاربر در سراسر برنامه است.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    try {
      const currentUser = await fetchCurrentUser()
      setUser(currentUser)
      return currentUser
    } catch {
      setUser(null)
      return null
    }
  }, [])

  useEffect(() => {
    if (!isLoading && user?.mustChangePassword && pathname !== '/settings/password') {
      router.replace('/settings/password')
    }
  }, [isLoading, pathname, router, user?.mustChangePassword])

  // بازیابی نشست جاری هنگام بارگذاری اولیه
  useEffect(() => {
    let cancelled = false

    async function initSession(): Promise<void> {
      try {
        const currentUser = await fetchCurrentUser()
        if (!cancelled) setUser(currentUser)
      } catch {
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void initSession()
    return () => {
      cancelled = true
    }
  }, [])

  const login = useCallback(
    async (usernameOrEmail: string, password: string): Promise<AuthUser> => {
      const session = await loginRequest({ usernameOrEmail, password })
      setUser(session)
      return session
    },
    [],
  )

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest()
    } catch {
      // خروج محلی در هر حالتی انجام می‌شود
    }
    setUser(null)
    router.replace(ROUTES.login)
  }, [router])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: user !== null,
      login,
      logout,
      refreshUser,
      hasPermission: (permission) => checkPermission(user, permission),
      hasAnyPermission: (permissions) => checkAnyPermission(user, permissions),
      hasRole: (role) => checkRole(user, role),
      hasAnyRole: (roles) => checkAnyRole(user, roles),
    }),
    [user, isLoading, login, logout, refreshUser],
  )

  if (!isLoading && user?.mustChangePassword && pathname !== '/settings/password') {
    return (
      <main className="grid min-h-screen place-items-center p-6" dir="rtl" aria-live="polite">
        <p>برای ادامه، ابتدا رمز اولیهٔ حساب را تغییر دهید…</p>
      </main>
    )
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
