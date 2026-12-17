'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  LoaderCircle,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  X,
} from 'lucide-react'
import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Modal } from '@/components/ui/modal'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardFooter, CardHeader, CardTable } from '@/components/ui/card'
import { Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui/dropdown'
import type { AdminPermission, AdminRole, AdminUser } from '@/features/users/types'

const PAGE_SIZES = [5, 10, 25, 50]

/** فهرست نقش‌ها با چیدمان مترونیک. */
export function RoleManagement() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission(PERMISSIONS.rolesManage)

  const [roles, setRoles] = useState<AdminRole[]>([])
  const [permissions, setPermissions] = useState<AdminPermission[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [pageIndex, setPageIndex] = useState(0)
  const [pageSize, setPageSize] = useState(10)

  const [editing, setEditing] = useState<AdminRole | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [deleting, setDeleting] = useState<AdminRole | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [roleList, permissionList, userList] = await Promise.all([
        apiGet<AdminRole[]>('/api/admin/roles'),
        apiGet<AdminPermission[]>('/api/admin/permissions').catch(() => [] as AdminPermission[]),
        apiGet<AdminUser[]>('/api/admin/users').catch(() => [] as AdminUser[]),
      ])
      setRoles(roleList)
      setPermissions(permissionList)
      setUsers(userList)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری نقش‌ها ناموفق بود')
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
    if (query.length === 0) return roles
    return roles.filter(
      (role) =>
        role.name.toLowerCase().includes(query) ||
        (role.description ?? '').toLowerCase().includes(query),
    )
  }, [roles, search])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(pageIndex, pageCount - 1)
  const pageRoles = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize)
  const from = filtered.length === 0 ? 0 : safePage * pageSize + 1
  const to = Math.min(filtered.length, (safePage + 1) * pageSize)

  useEffect(() => {
    setPageIndex(0)
  }, [search, pageSize])

  async function removeRole(role: AdminRole): Promise<void> {
    try {
      await apiDelete(`/api/admin/roles/${role.id}`)
      setDeleting(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حذف نقش ناموفق بود')
    }
  }

  if (!canManage) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-card-foreground">
        <h1 className="text-lg font-semibold text-foreground">دسترسی ندارید</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          شما مجوز «Roles.Manage» برای مشاهدهٔ این صفحه را ندارید.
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
              <Shield className="size-5" />
            </span>
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                نقش‌ها
              </h1>
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href="/admin" className="transition-colors hover:text-primary">
                  داشبورد
                </Link>
                <ChevronLeft className="size-3" />
                <span>نقش‌ها</span>
              </nav>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full border border-border bg-muted/50 px-3 py-1">
              {filtered.length} نقش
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
          <div className="relative">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="جستجوی نقش‌ها"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') setSearch(searchInput)
              }}
              disabled={isLoading}
              className="w-full ps-9 pe-8 md:w-64"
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
          <div className="flex items-center justify-end sm:ms-auto">
            <Button onClick={() => setShowCreate(true)} disabled={isLoading}>
              <Plus className="size-4" />
              افزودن نقش
            </Button>
          </div>
        </CardHeader>

        <CardTable className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">نقش</th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">
                  توضیحات
                </th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">
                  مجوزها
                </th>
                <th className="h-10 w-10 px-5" />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center">
                    <Spinner className="mx-auto" />
                  </td>
                </tr>
              ) : pageRoles.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-12 text-center text-muted-foreground">
                    نقشی یافت نشد
                  </td>
                </tr>
              ) : (
                pageRoles.map((role) => (
                  <tr
                    key={role.id}
                    className="border-b border-border transition-colors last:border-0 hover:bg-muted/40"
                  >
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{role.name}</span>
                        {role.isSystemRole && (
                          <Badge variant="outline">
                            <ShieldAlert className="size-3 text-destructive" />
                            سیستمی
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="max-w-64 px-5 py-3 text-sm text-muted-foreground">
                      <span className="line-clamp-1">{role.description || '-'}</span>
                    </td>
                    <td className="px-5 py-3">
                      {role.permissions.length === 0 ? (
                        <span className="text-muted-foreground">-</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1">
                          {role.permissions.slice(0, 3).map((permission) => (
                            <Badge key={permission} variant="outline">
                              {permission}
                            </Badge>
                          ))}
                          {role.permissions.length > 3 && (
                            <span className="ms-1 text-xs text-muted-foreground">
                              {role.permissions.length - 3} بیشتر
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end">
                        <Dropdown
                          align="end"
                          trigger={
                            <span className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                              <Ellipsis className="size-4" />
                            </span>
                          }
                        >
                          <DropdownItem onSelect={() => setEditing(role)}>ویرایش نقش</DropdownItem>
                          <DropdownSeparator />
                          <DropdownItem
                            destructive
                            disabled={role.isSystemRole}
                            onSelect={() => setDeleting(role)}
                          >
                            حذف نقش
                          </DropdownItem>
                        </Dropdown>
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
              <span className="px-1 text-sm text-muted-foreground">
                {safePage + 1} / {pageCount}
              </span>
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

      {(showCreate || editing) && (
        <RoleDialog
          role={editing}
          permissions={permissions}
          users={users}
          onClose={() => {
            setShowCreate(false)
            setEditing(null)
          }}
          onSaved={async () => {
            setShowCreate(false)
            setEditing(null)
            await load()
          }}
          onError={setError}
        />
      )}

      {deleting && (
        <Modal title="حذف نقش" onClose={() => setDeleting(null)}>
          <p className="text-sm text-muted-foreground">
            آیا از حذف نقش «{deleting.name}» مطمئن هستید؟ این عمل قابل بازگشت نیست.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              انصراف
            </Button>
            <Button variant="danger" onClick={() => void removeRole(deleting)}>
              حذف نقش
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function RoleDialog({
  role,
  permissions,
  users,
  onClose,
  onSaved,
  onError,
}: {
  role: AdminRole | null
  permissions: AdminPermission[]
  users: AdminUser[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (message: string) => void
}) {
  const isSystem = Boolean(role?.isSystemRole)
  const [name, setName] = useState(role?.name ?? '')
  const [description, setDescription] = useState(role?.description ?? '')
  const [selected, setSelected] = useState<Set<string>>(
    new Set(permissions.filter((p) => role?.permissions.includes(p.key)).map((p) => p.id)),
  )
  const [permSearch, setPermSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const affectedUsers = useMemo(
    () => (role ? users.filter((u) => u.roles.includes(role.name)) : []),
    [role, users],
  )

  const initialIds = useMemo(
    () => new Set(permissions.filter((p) => role?.permissions.includes(p.key)).map((p) => p.id)),
    [permissions, role],
  )

  const addedPerms = useMemo(
    () => permissions.filter((p) => selected.has(p.id) && !initialIds.has(p.id)),
    [permissions, selected, initialIds],
  )
  const removedPerms = useMemo(
    () => permissions.filter((p) => !selected.has(p.id) && initialIds.has(p.id)),
    [permissions, selected, initialIds],
  )

  const grouped = useMemo(() => {
    const query = permSearch.trim().toLowerCase()
    const map = new Map<string, AdminPermission[]>()
    for (const permission of permissions) {
      if (query && !permission.key.toLowerCase().includes(query) && !(permission.description ?? '').toLowerCase().includes(query)) continue
      const list = map.get(permission.group) ?? []
      list.push(permission)
      map.set(permission.group, list)
    }
    return [...map.entries()]
  }, [permissions, permSearch])

  function toggle(permissionId: string): void {
    setSelected((previous) => {
      const next = new Set(previous)
      if (next.has(permissionId)) next.delete(permissionId)
      else next.add(permissionId)
      return next
    })
  }

  async function save(): Promise<void> {
    setIsSaving(true)
    try {
      const isEdit = Boolean(role)
      const saved = isEdit
        ? await apiPut<AdminRole>(`/api/admin/roles/${role!.id}`, { name, description })
        : await apiPost<AdminRole>('/api/admin/roles', { name, description })
      if (!isSystem) {
        await apiPut(`/api/admin/roles/${saved.id}/permissions`, { permissionIds: [...selected] })
      }
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ذخیرهٔ نقش ناموفق بود')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal title={role ? 'ویرایش نقش' : 'افزودن نقش'} onClose={onClose} className="max-w-xl">
      <div className="space-y-4">
        {isSystem && (
          <p className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            نقش سیستمی است؛ نام و مجوزهای آن قابل تغییر نیستند.
          </p>
        )}
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">نام نقش</label>
          <Input value={name} onChange={(event) => setName(event.target.value)} required disabled={isSystem} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">توضیحات</label>
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="توضیح اختیاری"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">مجوزها</label>
          <Input
            placeholder="جستجوی مجوزها"
            value={permSearch}
            onChange={(event) => setPermSearch(event.target.value)}
            className="mb-2"
          />
          <div className="max-h-64 space-y-3 overflow-y-auto rounded-md border border-input p-3">
            {grouped.length === 0 ? (
              <p className="text-sm text-muted-foreground">مجوزی یافت نشد.</p>
            ) : (
              grouped.map(([group, items]) => (
                <div key={group} className="space-y-1">
                  <div className="text-xs font-medium uppercase text-muted-foreground/70">
                    {group}
                  </div>
                  {items.map((permission) => (
                    <label
                      key={permission.id}
                      className="flex cursor-pointer items-start justify-between gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent"
                    >
                      <span className="flex flex-col">
                        <span className="font-medium text-foreground" dir="ltr">
                          {permission.key}
                        </span>
                        {permission.description && (
                          <span className="text-xs text-muted-foreground">
                            {permission.description}
                          </span>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        checked={selected.has(permission.id)}
                        onChange={() => toggle(permission.id)}
                        className="mt-1 accent-primary"
                        disabled={isSystem}
                      />
                    </label>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
        {(addedPerms.length > 0 || removedPerms.length > 0 || affectedUsers.length > 0) && (
          <div className="rounded-md border border-border bg-muted/30 p-3 text-xs">
            <p className="mb-1 font-medium text-foreground">پیش‌نمایش تأثیر</p>
            {addedPerms.length > 0 && (
              <p className="text-success">+ {addedPerms.map((p) => p.key).join('، ')}</p>
            )}
            {removedPerms.length > 0 && (
              <p className="text-destructive">- {removedPerms.map((p) => p.key).join('، ')}</p>
            )}
            {affectedUsers.length > 0 && (
              <p className="mt-1 text-muted-foreground">
                کاربران تحت تأثیر: {affectedUsers.map((u) => u.username).join('، ')}
              </p>
            )}
          </div>
        )}
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-muted-foreground">{selected.size} مجوز انتخاب شده</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} disabled={isSaving}>
              انصراف
            </Button>
            <Button onClick={() => void save()} disabled={isSaving || name.trim().length === 0}>
              {isSaving && <LoaderCircle className="size-4 animate-spin" />}
              {role ? 'ذخیرهٔ تغییرات' : 'ایجاد نقش'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
