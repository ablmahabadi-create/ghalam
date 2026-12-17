'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  LoaderCircle,
  Plus,
  Power,
  Search,
  Users,
  X,
} from 'lucide-react'
import { apiGet, apiPost, apiPut } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS, ROUTES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge, BadgeDot } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Modal } from '@/components/ui/modal'
import { SharedForm } from '@/components/admin/shared-form'
import { Spinner } from '@/components/ui/spinner'
import { Avatar } from '@/components/ui/avatar'
import { Card, CardFooter, CardHeader, CardTable } from '@/components/ui/card'
import { Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui/dropdown'
import { cn } from '@/lib/utils'
import { getInitials, type AdminRole, type AdminUser } from './types'

type StatusFilter = 'all' | 'active' | 'inactive'

const PAGE_SIZES = [5, 10, 25, 50]

function StatusBadge({ active }: { active: boolean }) {
  return (
    <Badge variant={active ? 'success' : 'warning'} appearance="ghost">
      <BadgeDot />
      {active ? 'فعال' : 'غیرفعال'}
    </Badge>
  )
}

/** فهرست کاربران با چیدمان و سبک لیست کاربران مترونیک. */
export function UserManagement() {
  const router = useRouter()
  const { hasPermission } = useAuth()
  const canManage = hasPermission(PERMISSIONS.usersManage)

  const [users, setUsers] = useState<AdminUser[]>([])
  const [roles, setRoles] = useState<AdminRole[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [pageIndex, setPageIndex] = useState(0)
  const [pageSize, setPageSize] = useState(10)

  const [showCreate, setShowCreate] = useState(false)
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [userList, roleList] = await Promise.all([
        apiGet<AdminUser[]>('/api/admin/users'),
        apiGet<AdminRole[]>('/api/admin/roles').catch(() => [] as AdminRole[]),
      ])
      setUsers(userList)
      setRoles(roleList)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری کاربران ناموفق بود')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (canManage) void load()
    else setIsLoading(false)
  }, [canManage, load])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return users.filter((user) => {
      const matchesSearch =
        query.length === 0 ||
        user.username.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.fullName.toLowerCase().includes(query)
      const matchesRole = roleFilter === 'all' || user.roles.includes(roleFilter)
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? user.isActive : !user.isActive)
      return matchesSearch && matchesRole && matchesStatus
    })
  }, [users, search, roleFilter, statusFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(pageIndex, pageCount - 1)
  const pageUsers = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize)
  const from = filtered.length === 0 ? 0 : safePage * pageSize + 1
  const to = Math.min(filtered.length, (safePage + 1) * pageSize)

  useEffect(() => {
    setPageIndex(0)
  }, [search, roleFilter, statusFilter, pageSize])

  async function toggleActive(user: AdminUser): Promise<void> {
    setBusyUserId(user.id)
    try {
      await apiPut(`/api/admin/users/${user.id}/status`, { isActive: !user.isActive })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تغییر وضعیت ناموفق بود')
    } finally {
      setBusyUserId(null)
    }
  }

  if (!canManage) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-card-foreground">
        <h1 className="text-lg font-semibold text-foreground">دسترسی ندارید</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          شما مجوز «Users.Manage» برای مشاهدهٔ این صفحه را ندارید.
        </p>
      </div>
    )
  }

  return (
    <div>
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="absolute inset-0 opacity-[0.04] [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:20px_20px]" />
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Users className="size-5" />
            </span>
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                مدیریت کاربران
              </h1>
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href="/admin" className="transition-colors hover:text-primary">
                  داشبورد
                </Link>
                <ChevronLeft className="size-3" />
                <span>کاربران</span>
              </nav>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full border border-border bg-muted/50 px-3 py-1">
              {filtered.length} کاربر
            </span>
          </div>
        </div>
      </header>

      {error && (
        <Alert variant="error" className="mb-5 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="بستن">
            <X className="size-4" />
          </button>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex-col items-stretch py-5 sm:flex-row sm:items-center">
          <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="جستجوی کاربران"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') setSearch(searchInput)
                }}
                disabled={isLoading}
                className="w-full ps-9 pe-8 sm:w-40 md:w-64"
              />
              {searchInput.length > 0 && (
                <button
                  type="button"
                  aria-label="پاک‌کردن جستجو"
                  onClick={() => {
                    setSearchInput('')
                    setSearch('')
                  }}
                  className="absolute end-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <Select
              value={roleFilter}
              onChange={(event) => setRoleFilter(event.target.value)}
              disabled={isLoading}
              className="w-full sm:w-36"
              aria-label="فیلتر بر اساس نقش"
            >
              <option value="all">همهٔ نقش‌ها</option>
              {roles.map((role) => (
                <option key={role.id} value={role.name}>
                  {role.name}
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              disabled={isLoading}
              className="w-full sm:w-36"
              aria-label="فیلتر بر اساس وضعیت"
            >
              <option value="all">همهٔ کاربران</option>
              <option value="active">فعال</option>
              <option value="inactive">غیرفعال</option>
            </Select>
          </div>
          <div className="flex items-center justify-end">
            <Button onClick={() => setShowCreate(true)} disabled={isLoading}>
              <Plus className="size-4" />
              افزودن کاربر
            </Button>
          </div>
        </CardHeader>

        <CardTable className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">کاربر</th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">نقش</th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">وضعیت</th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">
                  نام کاربری
                </th>
                <th className="h-10 w-10 px-5" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <Spinner className="mx-auto" />
                  </td>
                </tr>
              ) : pageUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-muted-foreground">
                    کاربری یافت نشد
                  </td>
                </tr>
              ) : (
                pageUsers.map((user) => (
                  <tr
                    key={user.id}
                    onClick={() => router.push(`${ROUTES.adminUsers}/${user.id}`)}
                    className="cursor-pointer border-b border-border transition-colors last:border-0 hover:bg-muted/40"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar initials={getInitials(user.fullName || user.username)} />
                        <div className="space-y-px">
                          <div className="text-sm font-medium text-foreground">
                            {user.fullName || user.username}
                          </div>
                          <div className="text-xs text-muted-foreground" dir="ltr">
                            {user.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {user.roles.length === 0 ? (
                          <span className="text-muted-foreground">-</span>
                        ) : (
                          user.roles.map((role) => (
                            <Badge key={role} variant="secondary">
                              {role}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge active={user.isActive} />
                    </td>
                    <td className="px-5 py-3 text-sm text-muted-foreground" dir="ltr">
                      {user.username}
                    </td>
                    <td className="px-5 py-3">
                      <div
                        className="flex items-center justify-end gap-1"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Dropdown
                          align="end"
                          trigger={
                            <span className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                              <Ellipsis className="size-4" />
                            </span>
                          }
                        >
                          <DropdownItem
                            onSelect={() => router.push(`${ROUTES.adminUsers}/${user.id}`)}
                          >
                            مشاهدهٔ پروفایل
                          </DropdownItem>
                          <DropdownItem
                            onSelect={() => router.push(`${ROUTES.adminUsers}/${user.id}`)}
                          >
                            تخصیص نقش
                          </DropdownItem>
                          <DropdownSeparator />
                          <DropdownItem
                            destructive
                            disabled={busyUserId === user.id}
                            onSelect={() => void toggleActive(user)}
                          >
                            {user.isActive ? 'غیرفعال‌سازی حساب' : 'فعال‌سازی حساب'}
                          </DropdownItem>
                        </Dropdown>
                        <ChevronLeft className="size-3.5 text-muted-foreground/70" />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardTable>

        <CardFooter className="flex-wrap justify-between gap-2.5 py-3">
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-muted-foreground">تعداد در صفحه</span>
            <Select
              value={String(pageSize)}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="w-fit"
              aria-label="تعداد سطر در صفحه"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-muted-foreground">
              {from} - {to} از {filtered.length}
            </span>
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={safePage === 0}
                onClick={() => setPageIndex((value) => Math.max(0, value - 1))}
                aria-label="صفحهٔ قبل"
              >
                <ChevronRight className="size-4" />
              </Button>
              {Array.from({ length: pageCount }, (_, index) => index)
                .filter(
                  (index) =>
                    index === 0 || index === pageCount - 1 || Math.abs(index - safePage) <= 1,
                )
                .map((index, position, list) => (
                  <span key={index} className="flex items-center">
                    {position > 0 && index - list[position - 1]! > 1 && (
                      <span className="px-1 text-sm text-muted-foreground">...</span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className={cn(
                        'size-7 text-sm text-muted-foreground',
                        index === safePage && 'bg-accent text-accent-foreground',
                      )}
                      onClick={() => setPageIndex(index)}
                    >
                      {index + 1}
                    </Button>
                  </span>
                ))}
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={safePage >= pageCount - 1}
                onClick={() => setPageIndex((value) => Math.min(pageCount - 1, value + 1))}
                aria-label="صفحهٔ بعد"
              >
                <ChevronLeft className="size-4" />
              </Button>
            </div>
          </div>
        </CardFooter>
      </Card>

      {showCreate && (
        <CreateUserModal
          roles={roles}
          onClose={() => setShowCreate(false)}
          onCreated={async () => {
            setShowCreate(false)
            await load()
          }}
          onError={setError}
        />
      )}
    </div>
  )
}

function CreateUserModal({
  roles,
  onClose,
  onCreated,
  onError,
}: {
  roles: AdminRole[]
  onClose: () => void
  onCreated: () => Promise<void>
  onError: (message: string) => void
}) {
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set())

  function toggleRole(roleId: string): void {
    setRoleIds((previous) => {
      const next = new Set(previous)
      if (next.has(roleId)) next.delete(roleId)
      else next.add(roleId)
      return next
    })
  }

  return (
    <Modal title="افزودن کاربر" onClose={onClose}>
      <SharedForm
        initialValues={{ username: '', email: '', fullName: '', password: '' }}
        schema={{
          username: { rules: [{ type: 'required' }, { type: 'minLength', value: 3 }] },
          email: { rules: [{ type: 'required' }, { type: 'email' }] },
          fullName: { rules: [{ type: 'required' }] },
          password: { rules: [{ type: 'required' }, { type: 'minLength', value: 8 }] },
        }}
        submitLabel="ایجاد کاربر"
        onSubmit={async (values) => {
          await apiPost('/api/admin/users', {
            username: values.username,
            email: values.email,
            password: values.password,
            fullName: values.fullName,
            roleIds: [...roleIds],
          })
          await onCreated()
          onClose()
        }}
      >
        {(ctx) => (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">نام کاربری</label>
                <Input dir="ltr" value={String(ctx.values.username ?? '')} onChange={(e) => ctx.setValue('username', e.target.value)} />
                {ctx.errors.username && <p className="text-xs text-destructive">{ctx.errors.username}</p>}
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">نام کامل</label>
                <Input value={String(ctx.values.fullName ?? '')} onChange={(e) => ctx.setValue('fullName', e.target.value)} />
                {ctx.errors.fullName && <p className="text-xs text-destructive">{ctx.errors.fullName}</p>}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">ایمیل</label>
              <Input dir="ltr" type="email" value={String(ctx.values.email ?? '')} onChange={(e) => ctx.setValue('email', e.target.value)} />
              {ctx.errors.email && <p className="text-xs text-destructive">{ctx.errors.email}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">رمز عبور</label>
              <Input
                dir="ltr"
                type="password"
                value={String(ctx.values.password ?? '')}
                onChange={(e) => ctx.setValue('password', e.target.value)}
                placeholder="حداقل ۸ کاراکتر شامل حرف بزرگ، کوچک، رقم و نماد"
              />
              {ctx.errors.password && <p className="text-xs text-destructive">{ctx.errors.password}</p>}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">نقش‌ها</label>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border border-border p-2">
                {roles.length === 0 ? (
                  <p className="py-2 text-center text-xs text-muted-foreground">نقشی یافت نشد</p>
                ) : (
                  roles.map((role) => (
                    <label
                      key={role.id}
                      className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent"
                    >
                      <span className="text-foreground">{role.name}</span>
                      <input
                        type="checkbox"
                        checked={roleIds.has(role.id)}
                        onChange={() => toggleRole(role.id)}
                        className="accent-primary"
                      />
                    </label>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </SharedForm>
    </Modal>
  )
}
