'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  Check,
  ChevronLeft,
  LoaderCircle,
  MoveRight,
  Power,
  ShieldCheck,
  User,
  UserPen,
} from 'lucide-react'
import { apiGet, apiPut } from '@/lib/api/client'
import { Button } from '@/components/ui/button'
import { Badge, BadgeDot } from '@/components/ui/badge'
import { Avatar } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { Modal } from '@/components/ui/modal'
import { Alert } from '@/components/ui/alert'
import { Select } from '@/components/ui/select'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { ROUTES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { getInitials, type AdminRole, type AdminUser, type AdminBookSummary } from './types'

type TabKey = 'profile' | 'roles'

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge variant={active ? 'success' : 'warning'} appearance="ghost">
      <BadgeDot />
      {active ? 'فعال' : 'غیرفعال'}
    </Badge>
  )
}

/** صفحهٔ پروفایل کاربر با چیدمان مترونیک (هیرو، تب‌ها، پروفایل و ناحیهٔ خطر). */
export function UserDetail() {
  const params = useParams<{ id: string }>()
  const userId = params?.id ?? ''

  const [user, setUser] = useState<AdminUser | null>(null)
  const [roles, setRoles] = useState<AdminRole[]>([])
  const [books, setBooks] = useState<AdminBookSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabKey>('profile')
  const [showEdit, setShowEdit] = useState(false)
  const [showDeactivate, setShowDeactivate] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [userData, roleList, bookList] = await Promise.all([
        apiGet<AdminUser>(`/api/admin/users/${userId}`),
        apiGet<AdminRole[]>('/api/admin/roles').catch(() => [] as AdminRole[]),
        apiGet<AdminBookSummary[]>(`/api/admin/users/${userId}/books`).catch(() => [] as AdminBookSummary[]),
      ])
      setRoles(roleList)
      setUser(userData)
      setBooks(bookList)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری کاربر ناموفق بود')
    } finally {
      setIsLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  async function copyId(): Promise<void> {
    if (!user) return
    try {
      await navigator.clipboard.writeText(user.id)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  async function toggleActive(): Promise<void> {
    if (!user) return
    try {
      await apiPut(`/api/admin/users/${user.id}/status`, { isActive: !user.isActive })
      setShowDeactivate(false)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر وضعیت ناموفق بود')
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
                پروفایل کاربر
              </h1>
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href="/admin" className="transition-colors hover:text-primary">
                  داشبورد
                </Link>
                <ChevronLeft className="size-3" />
                <Link href={ROUTES.adminUsers} className="transition-colors hover:text-primary">
                  مدیریت کاربران
                </Link>
                <ChevronLeft className="size-3" />
                <span>پروفایل کاربر</span>
              </nav>
            </div>
          </div>
          <Button variant="secondary" onClick={() => window.history.back()}>
            <MoveRight className="size-4" />
            بازگشت به کاربران
          </Button>
        </div>
      </header>

      {error && (
        <Alert variant="error" className="mb-5">
          {error}
        </Alert>
      )}

      {/* هیرو */}
      <div className="mb-5 flex items-center gap-5">
        {isLoading || !user ? (
          <>
            <Skeleton className="size-14 rounded-full" />
            <div className="space-y-1">
              <Skeleton className="h-6 w-36" />
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-5 w-60" />
            </div>
          </>
        ) : (
          <>
            <Avatar
              initials={getInitials(user.fullName || user.username)}
              className="size-14 text-xl"
            />
            <div className="space-y-px">
              <div className="text-base font-medium text-foreground">
                {user.fullName || user.username}
              </div>
              <div className="text-sm text-muted-foreground" dir="ltr">
                {user.email}
              </div>
              <button
                type="button"
                onClick={() => void copyId()}
                title="برای کپی کلیک کنید"
                className="mt-1 inline-flex items-center gap-1.5 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
              >
                <span dir="ltr">شناسه کاربر: {user.id}</span>
                {copied && <Check className="size-3 text-success" />}
              </button>
            </div>
          </>
        )}
      </div>

      {/* تب‌ها */}
      <div className="mb-5 flex items-center gap-1 border-b border-border">
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={cn(
            'inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            tab === 'profile'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <UserPen className="size-4" />
          پروفایل
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={cn(
            'inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            tab === 'roles'
              ? 'border-primary text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          <ShieldCheck className="size-4" />
          نقش‌ها و دسترسی
        </button>
      </div>

      {isLoading || !user ? (
        !isLoading && (
          <div className="rounded-xl border border-border bg-card p-10 text-center">
            <p className="text-sm text-muted-foreground">کاربری با این شناسه یافت نشد.</p>
            <Link
              href={ROUTES.adminUsers}
              className="mt-3 inline-flex text-sm font-medium text-primary hover:underline"
            >
              بازگشت به فهرست کاربران
            </Link>
          </div>
        )
      ) : tab === 'profile' ? (
        <div className="space-y-10">
          <Card>
            <CardContent>
              <dl className="mb-5 grid grid-cols-[auto_1fr] gap-3 text-sm [&_dt]:text-muted-foreground">
                <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                  <dt className="flex md:w-64">نام کامل:</dt>
                  <dd>{user.fullName || 'در دسترس نیست'}</dd>
                </div>
                <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                  <dt>نام کاربری:</dt>
                  <dd dir="ltr" className="text-start">
                    {user.username}
                  </dd>
                </div>
                <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                  <dt>ایمیل:</dt>
                  <dd dir="ltr" className="text-start">
                    {user.email}
                  </dd>
                </div>
                <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                  <dt>نقش:</dt>
                  <dd className="flex flex-wrap items-center gap-1.5">
                    {user.roles.length === 0 ? (
                      <span className="text-muted-foreground">بدون نقش</span>
                    ) : (
                      user.roles.map((role) => (
                        <Badge key={role} variant="secondary">
                          {role}
                        </Badge>
                      ))
                    )}
                  </dd>
                </div>
                <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                  <dt>وضعیت:</dt>
                  <dd>
                    <StatusBadge active={user.isActive} />
                  </dd>
                </div>
                <div className="col-span-2 grid grid-cols-subgrid items-baseline">
                  <dt>تعداد مجوزها:</dt>
                  <dd>{user.permissions.length}</dd>
                </div>
              </dl>
              <div className="mb-5 space-y-2">
                <h3 className="text-sm font-semibold text-foreground">کتاب‌های کاربر</h3>
                {books.length === 0 ? (
                  <p className="text-sm text-muted-foreground">کتابی برای این کاربر ثبت نشده است.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {books.map((book) => (
                      <li
                        key={book.id}
                        className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
                      >
                        <span className="font-medium text-foreground">{book.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {book.status} · {book.processedChunks}/{book.totalChunks}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <Button variant="secondary" onClick={() => setShowEdit(true)}>
                ویرایش اطلاعات کاربر
              </Button>
            </CardContent>
          </Card>

          {/* ناحیهٔ خطر */}
          <div className="space-y-3">
            <h2 className="font-semibold text-destructive">ناحیهٔ خطر</h2>
            <Card>
              <CardContent>
                <h3 className="mb-3 font-semibold">
                  {user.isActive ? 'غیرفعال‌سازی حساب کاربری' : 'فعال‌سازی حساب کاربری'}
                </h3>
                <p className="mb-4 text-sm text-muted-foreground">
                  {user.isActive
                    ? 'با غیرفعال‌سازی، کاربر دیگر نمی‌تواند وارد سامانه شود. این عمل قابل بازگشت است.'
                    : 'با فعال‌سازی، کاربر می‌تواند دوباره وارد سامانه شود.'}
                </p>
                <Button
                  variant={user.isActive ? 'danger' : 'secondary'}
                  onClick={() => setShowDeactivate(true)}
                >
                  <Power className="size-4" />
                  {user.isActive ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <RolesPanel user={user} roles={roles} onSaved={load} onError={setError} />
      )}

      {showEdit && (
        <EditUserModal
          user={user!}
          roles={roles}
          onClose={() => setShowEdit(false)}
          onSaved={async () => {
            setShowEdit(false)
            await load()
          }}
          onError={setError}
        />
      )}

      {showDeactivate && (
        <Modal
          title={user!.isActive ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
          onClose={() => setShowDeactivate(false)}
        >
          <p className="text-sm text-muted-foreground">
            {user!.isActive
              ? `آیا از غیرفعال‌سازی حساب «${user!.fullName || user!.username}» مطمئن هستید؟`
              : `آیا می‌خواهید حساب «${user!.fullName || user!.username}» را فعال کنید؟`}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowDeactivate(false)}>
              انصراف
            </Button>
            <Button
              variant={user!.isActive ? 'danger' : 'primary'}
              onClick={() => void toggleActive()}
            >
              {user!.isActive ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function RolesPanel({
  user,
  roles,
  onSaved,
  onError,
}: {
  user: AdminUser
  roles: AdminRole[]
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const [selected, setSelected] = useState<Set<string>>(
    new Set(roles.filter((role) => user.roles.includes(role.name)).map((role) => role.id)),
  )
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    setSelected(new Set(roles.filter((role) => user.roles.includes(role.name)).map((r) => r.id)))
  }, [roles, user])

  function toggle(roleId: string): void {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(roleId)) next.delete(roleId)
      else next.add(roleId)
      return next
    })
  }

  async function save(): Promise<void> {
    setIsSaving(true)
    try {
      await apiPut(`/api/admin/users/${user.id}/roles`, { roleIds: [...selected] })
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'به‌روزرسانی نقش‌ها ناموفق بود')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="py-4">
        <div>
        <h2 className="text-base font-semibold">تخصیص نقش‌ها</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          نقش‌های کاربر را انتخاب کنید؛ مجوزها و منوهای دسترسی به‌صورت خودکار به‌روزرسانی می‌شوند.
        </p>
        </div>
      </CardHeader>
      <div className="space-y-1 p-5">
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">نقشی تعریف نشده است.</p>
        ) : (
          roles.map((role) => (
            <label
              key={role.id}
              className="flex cursor-pointer items-center justify-between rounded-md px-2 py-2 text-sm transition-colors hover:bg-accent"
            >
              <span className="flex flex-col">
                <span className="font-medium text-foreground">
                  {role.name}
                  {role.isSystemRole && (
                    <Badge variant="outline" className="ms-2">
                      سیستمی
                    </Badge>
                  )}
                </span>
                {role.description && (
                  <span className="text-xs text-muted-foreground">{role.description}</span>
                )}
              </span>
              <input
                type="checkbox"
                checked={selected.has(role.id)}
                onChange={() => toggle(role.id)}
                className="accent-primary"
              />
            </label>
          ))
        )}
      </div>
      <div className="flex items-center justify-between border-t border-border px-5 py-3">
        <span className="text-xs text-muted-foreground">
          {selected.size} نقش انتخاب شده
        </span>
        <Button onClick={() => void save()} disabled={isSaving}>
          {isSaving && <LoaderCircle className="size-4 animate-spin" />}
          ذخیرهٔ نقش‌ها
        </Button>
      </div>
    </Card>
  )
}

function EditUserModal({
  user,
  roles,
  onClose,
  onSaved,
  onError,
}: {
  user: AdminUser
  roles: AdminRole[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const [roleIds, setRoleIds] = useState<Set<string>>(
    new Set(roles.filter((role) => user.roles.includes(role.name)).map((role) => role.id)),
  )
  const [isActive, setIsActive] = useState(user.isActive)
  const [isSaving, setIsSaving] = useState(false)

  function toggle(roleId: string): void {
    setRoleIds((previous) => {
      const next = new Set(previous)
      if (next.has(roleId)) next.delete(roleId)
      else next.add(roleId)
      return next
    })
  }

  async function save(): Promise<void> {
    setIsSaving(true)
    try {
      await apiPut(`/api/admin/users/${user.id}/roles`, { roleIds: [...roleIds] })
      if (isActive !== user.isActive) {
        await apiPut(`/api/admin/users/${user.id}/status`, { isActive })
      }
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ویرایش کاربر ناموفق بود')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal title="ویرایش اطلاعات کاربر" onClose={onClose}>
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">نام کامل</label>
            <input
              value={user.fullName}
              disabled
              className="h-[2.125rem] w-full rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">وضعیت</label>
            <Select
              value={isActive ? 'active' : 'inactive'}
              onChange={(event) => setIsActive(event.target.value === 'active')}
            >
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </Select>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">نقش‌ها</label>
          <div className="max-h-56 space-y-1 overflow-y-auto rounded-md border border-border p-2">
            {roles.map((role) => (
              <label
                key={role.id}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent"
              >
                <span className="text-foreground">{role.name}</span>
                <input
                  type="checkbox"
                  checked={roleIds.has(role.id)}
                  onChange={() => toggle(role.id)}
                  className="accent-primary"
                />
              </label>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>
            انصراف
          </Button>
          <Button onClick={() => void save()} disabled={isSaving}>
            {isSaving && <LoaderCircle className="size-4 animate-spin" />}
            ذخیرهٔ تغییرات
          </Button>
        </div>
      </div>
    </Modal>
  )
}
