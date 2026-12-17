'use client'

import Link from 'next/link'
import { ChevronLeft, KeyRound, LogOut, Shield, User } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { Avatar } from '@/components/ui/avatar'
import { Badge, BadgeDot } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { getInitials } from '@/features/users/types'
import { DesignSettingsPanel } from '@/components/settings/design-settings-panel'
import { AdminPrintDefaultsPanel } from '@/components/admin/print-defaults-panel'

/** پروفایل کاربر جاری در پنل مدیریت (جدا از حساب پنل سایت در /library/account). */
interface Session {
  id: string
  createdAtUtc: string
  expiresAtUtc: string
  revokedAtUtc: string | null
  isCurrent: boolean
}

export default function AdminAccountPage() {
  const { user, isLoading } = useAuth()
  const [sessions, setSessions] = useState<Session[]>([])
  const [loadingSessions, setLoadingSessions] = useState(false)

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true)
    try {
      const data = await apiGet<Session[]>('/api/auth/sessions')
      setSessions(data)
    } catch {
      setSessions([])
    } finally {
      setLoadingSessions(false)
    }
  }, [])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  async function revoke(id: string): Promise<void> {
    try {
      await apiDelete(`/api/auth/sessions/${id}`)
      await loadSessions()
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="absolute inset-0 opacity-[0.04] [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:20px_20px]" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <User className="size-5" />
            </span>
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                حساب کاربری
              </h1>
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href="/admin" className="transition-colors hover:text-primary">
                  داشبورد
                </Link>
                <ChevronLeft className="size-3" />
                <span>حساب کاربری</span>
              </nav>
            </div>
          </div>
        </div>
      </header>

      <div className="mb-5 flex items-center gap-5">
        {isLoading || !user ? (
          <>
            <Skeleton className="size-14 rounded-full" />
            <div className="space-y-1">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-4 w-48" />
            </div>
          </>
        ) : (
          <>
            <Avatar
              initials={getInitials(user.fullName || user.username)}
              className="size-14 text-xl"
            />
            <div className="space-y-px">
              <div className="text-base font-medium text-foreground">{user.fullName}</div>
              <div className="text-sm text-muted-foreground" dir="ltr">
                {user.email}
              </div>
            </div>
          </>
        )}
      </div>

      {user?.mustChangePassword && (
        <Alert variant="warning" className="mb-5">
          <span>ورود اولیه: لطفاً رمز عبور خود را تغییر دهید.</span>
          <Link href="/settings/password" className="ms-2 font-medium underline">تغییر رمز</Link>
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">اطلاعات پروفایل</h2>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-3 text-sm [&_dt]:text-muted-foreground">
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt className="flex md:w-40">نام کامل:</dt>
                <dd>{user?.fullName ?? '-'}</dd>
              </div>
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt>نام کاربری:</dt>
                <dd dir="ltr" className="text-start">
                  {user?.username ?? '-'}
                </dd>
              </div>
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt>ایمیل:</dt>
                <dd dir="ltr" className="text-start">
                  {user?.email ?? '-'}
                </dd>
              </div>
              <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                <dt>وضعیت:</dt>
                <dd>
                  <Badge variant={user?.isActive ? 'success' : 'warning'} appearance="ghost">
                    <BadgeDot />
                    {user?.isActive ? 'فعال' : 'غیرفعال'}
                  </Badge>
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">نقش‌ها و مجوزها</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-2 text-xs font-medium uppercase text-muted-foreground/70">
                نقش‌ها
              </div>
              <div className="flex flex-wrap gap-1.5">
                {user?.roles.length ? (
                  user.roles.map((role) => (
                    <Badge key={role} variant="secondary">
                      {role}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">بدون نقش</span>
                )}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs font-medium uppercase text-muted-foreground/70">
                مجوزها ({user?.permissions.length ?? 0})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {user?.permissions.length ? (
                  user.permissions.map((permission) => (
                    <Badge key={permission} variant="outline">
                      {permission}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">بدون مجوز</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">امنیت و نشست‌ها</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">تغییر رمز عبور</span>
              <Link href="/settings/password">
                <Button variant="secondary" size="sm">
                  <KeyRound className="size-4" /> تغییر رمز
                </Button>
              </Link>
            </div>
            <div>
              <div className="mb-2 text-xs font-medium uppercase text-muted-foreground/70">نشست‌ها</div>
              {loadingSessions ? (
                <Spinner />
              ) : sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">نشستی یافت نشد.</p>
              ) : (
                <ul className="space-y-2">
                  {sessions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-foreground">نشست</span>
                          {s.isCurrent && <Badge variant="success" appearance="ghost">جاری</Badge>}
                          {s.revokedAtUtc && <Badge variant="outline">لغو شده</Badge>}
                        </div>
                        <div className="text-xs text-muted-foreground" dir="ltr">
                          ایجاد: {new Date(s.createdAtUtc).toLocaleString()} · انقضا: {new Date(s.expiresAtUtc).toLocaleString()}
                        </div>
                      </div>
                      {!s.revokedAtUtc && !s.isCurrent && (
                        <Button variant="ghost" size="sm" onClick={() => void revoke(s.id)}>
                          <LogOut className="size-3.5 text-destructive" /> لغو
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">تنظیمات طراحی رابط کاربری</h2>
          </CardHeader>
          <CardContent>
            <DesignSettingsPanel />
          </CardContent>
        </Card>
      </div>

      <div className="mt-5">
        <Card>
          <CardHeader>
            <h2 className="text-base font-semibold">تنظیمات پیش‌فرض چاپ کتاب</h2>
          </CardHeader>
          <CardContent>
            <AdminPrintDefaultsPanel />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
