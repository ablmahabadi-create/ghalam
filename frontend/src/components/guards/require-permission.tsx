'use client'

import { useEffect, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ShieldAlert } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { FullScreenLoader } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import { PERMISSIONS, ROUTES } from '@/lib/constants'

/**
 * محافظ دسترسی پنل‌ها: در نبود نشست به صفحهٔ ورود و در نبود مجوز لازم به
 * صفحهٔ «دسترسی غیرمجاز» هدایت می‌کند. پنل سایت «Site.Access» و پنل مدیریت
 * «Admin.Access» می‌خواهد؛ هر دو ناحیه کاملاً جدا نگه داشته می‌شوند.
 */
export function RequirePermission({
  permission,
  children,
}: {
  permission: string
  children: ReactNode
}) {
  const { user, isLoading, hasPermission } = useAuth()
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

  if (!hasPermission(permission)) {
    const isSitePanel = permission === PERMISSIONS.siteAccess
    const alternative =
      isSitePanel && hasPermission(PERMISSIONS.adminAccess)
        ? { href: ROUTES.admin, label: 'رفتن به پنل مدیریت' }
        : hasPermission(PERMISSIONS.siteAccess)
          ? { href: ROUTES.siteHome, label: 'رفتن به پنل سایت' }
          : null

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-8 text-center text-card-foreground shadow-sm">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10">
            <ShieldAlert className="size-6 text-destructive" />
          </div>
          <h1 className="text-lg font-bold text-foreground">دسترسی غیرمجاز</h1>
          <p className="text-sm leading-6 text-muted-foreground">
            {isSitePanel
              ? 'حساب شما دسترسی لازم برای پنل سایت (ویراستار) را ندارد. برای دریافت دسترسی با مدیر سامانه تماس بگیرید.'
              : 'حساب شما دسترسی لازم برای پنل مدیریت را ندارد. این ناحیه تنها برای مدیران سامانه است.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {alternative && (
              <Link href={alternative.href}>
                <Button size="sm">{alternative.label}</Button>
              </Link>
            )}
            <Button size="sm" variant="secondary" onClick={() => void router.replace(ROUTES.login)}>
              ورود با حساب دیگر
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
