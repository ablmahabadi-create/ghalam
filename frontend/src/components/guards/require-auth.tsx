'use client'

import { useEffect, type ReactNode } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/use-auth'
import { FullScreenLoader } from '@/components/ui/spinner'
import { ROUTES } from '@/lib/constants'

/**
 * محافظ سمت کلاینت: در نبود نشست معتبر، کاربر را به صفحه ورود هدایت می‌کند.
 * (لایه اول محافظت در middleware انجام می‌شود.)
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!isLoading && !user) {
      const next = encodeURIComponent(pathname || ROUTES.home)
      router.replace(`${ROUTES.login}?next=${next}`)
    }
  }, [isLoading, user, router, pathname])

  if (isLoading) {
    return <FullScreenLoader label="در حال بررسی دسترسی…" />
  }

  if (!user) {
    return null
  }

  return <>{children}</>
}
