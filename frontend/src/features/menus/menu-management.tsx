'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, LoaderCircle, Plus, Search, Trash2, X } from 'lucide-react'
import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS, ROUTES } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Modal } from '@/components/ui/modal'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardHeader, CardTable } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { AdminMenuItem, AdminRole, AdminPermission } from '@/features/users/types'

function flatten(items: AdminMenuItem[], depth = 0): { item: AdminMenuItem; depth: number }[] {
  const out: { item: AdminMenuItem; depth: number }[] = []
  for (const item of items) {
    out.push({ item, depth })
    if (item.children?.length) out.push(...flatten(item.children, depth + 1))
  }
  return out
}

export function MenuManagement() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission(PERMISSIONS.menusManage)

  const [menus, setMenus] = useState<AdminMenuItem[]>([])
  const [roles, setRoles] = useState<AdminRole[]>([])
  const [permissions, setPermissions] = useState<AdminPermission[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [editing, setEditing] = useState<AdminMenuItem | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [deleting, setDeleting] = useState<AdminMenuItem | null>(null)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [menuList, roleList, permList] = await Promise.all([
        apiGet<AdminMenuItem[]>('/api/admin/menus'),
        apiGet<AdminRole[]>('/api/admin/roles').catch(() => [] as AdminRole[]),
        apiGet<AdminPermission[]>('/api/admin/permissions').catch(() => [] as AdminPermission[]),
      ])
      setMenus(menuList)
      setRoles(roleList)
      setPermissions(permList)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری منوها ناموفق بود')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (canManage) void load()
    else setIsLoading(false)
  }, [canManage, load])

  const flat = useMemo(() => flatten(menus), [menus])

  async function removeMenu(item: AdminMenuItem): Promise<void> {
    try {
      await apiDelete(`/api/admin/menus/${item.id}`)
      setDeleting(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حذف منو ناموفق بود')
    }
  }

  if (!canManage) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-card-foreground">
        <h1 className="text-lg font-semibold text-foreground">دسترسی ندارید</h1>
        <p className="mt-2 text-sm text-muted-foreground">شما مجوز «Menus.Manage» برای مشاهدهٔ این صفحه را ندارید.</p>
      </div>
    )
  }

  return (
    <div>
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">مدیریت منوها</h1>
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href="/admin" className="transition-colors hover:text-primary">داشبورد</Link>
                <ChevronLeft className="size-3" />
                <span>منوها</span>
              </nav>
            </div>
          </div>
          <Button onClick={() => setShowCreate(true)} disabled={isLoading}>
            <Plus className="size-4" /> افزودن منو
          </Button>
        </div>
      </header>

      {error && (
        <Alert variant="error" className="mb-5 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="بستن"><X className="size-4" /></button>
        </Alert>
      )}

      <CardTable className="overflow-x-auto">
        <table className="w-full text-start text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="h-10 px-5 text-start font-normal text-accent-foreground">عنوان</th>
              <th className="h-10 px-5 text-start font-normal text-accent-foreground">مسیر</th>
              <th className="h-10 px-5 text-start font-normal text-accent-foreground">ناحیه</th>
              <th className="h-10 px-5 text-start font-normal text-accent-foreground">مجوز</th>
              <th className="h-10 px-5 text-start font-normal text-accent-foreground">ترتیب</th>
              <th className="h-10 w-10 px-5" />
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="px-5 py-12 text-center"><Spinner className="mx-auto" /></td></tr>
            ) : flat.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">منویی یافت نشد</td></tr>
            ) : (
              flat.map(({ item, depth }) => (
                <tr key={item.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/40">
                  <td className="px-5 py-3">
                    <span style={{ paddingInlineStart: `${depth * 1.25}rem` }} className="font-medium text-foreground">
                      {item.title}
                    </span>
                    {!item.isActive && <Badge variant="outline" className="ms-2">غیرفعال</Badge>}
                  </td>
                  <td className="px-5 py-3 text-xs text-muted-foreground" dir="ltr">{item.path}</td>
                  <td className="px-5 py-3 text-xs">{item.area}</td>
                  <td className="px-5 py-3 text-xs text-muted-foreground" dir="ltr">{item.requiredPermission ?? '-'}</td>
                  <td className="px-5 py-3 text-xs">{item.sortOrder}</td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setEditing(item)}>ویرایش</Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleting(item)}>
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </CardTable>

      {(showCreate || editing) && (
        <MenuDialog
          item={editing}
          menus={menus}
          roles={roles}
          permissions={permissions}
          onClose={() => { setShowCreate(false); setEditing(null) }}
          onSaved={async () => { setShowCreate(false); setEditing(null); await load() }}
          onError={setError}
        />
      )}

      {deleting && (
        <Modal title="حذف منو" onClose={() => setDeleting(null)}>
          <p className="text-sm text-muted-foreground">آیا از حذف منو «{deleting.title}» مطمئن هستید؟</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleting(null)}>انصراف</Button>
            <Button variant="danger" onClick={() => void removeMenu(deleting)}>حذف</Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function MenuDialog({
  item,
  menus,
  roles,
  permissions,
  onClose,
  onSaved,
  onError,
}: {
  item: AdminMenuItem | null
  menus: AdminMenuItem[]
  roles: AdminRole[]
  permissions: AdminPermission[]
  onClose: () => void
  onSaved: () => Promise<void>
  onError: (msg: string) => void
}) {
  const [title, setTitle] = useState(item?.title ?? '')
  const [path, setPath] = useState(item?.path ?? '')
  const [icon, setIcon] = useState(item?.icon ?? '')
  const [sortOrder, setSortOrder] = useState(item?.sortOrder ?? 0)
  const [parentId, setParentId] = useState<string>(item?.parentId ?? '')
  const [requiredPermission, setRequiredPermission] = useState<string>(item?.requiredPermission ?? '')
  const [area, setArea] = useState<'Site' | 'Admin'>(item?.area ?? 'Admin')
  const [isActive, setIsActive] = useState(item?.isActive ?? true)
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set(item?.roleIds ?? []))
  const [isSaving, setIsSaving] = useState(false)

  const flatOptions = useMemo(() => flatten(menus).map(({ item }) => item).filter((m) => m.id !== item?.id), [menus, item])

  async function save(): Promise<void> {
    setIsSaving(true)
    try {
      const payload = {
        title,
        path,
        icon: icon.trim() || null,
        sortOrder: Number(sortOrder),
        parentId: parentId || null,
        requiredPermission: requiredPermission || null,
        area,
        isActive,
      }
      const saved = item
        ? await apiPut<AdminMenuItem>(`/api/admin/menus/${item.id}`, payload)
        : await apiPost<AdminMenuItem>('/api/admin/menus', payload)
      // role assignment is done via roles; menus store roleIds? Backend UpdateMenu doesn't accept roleIds.
      // RoleMenuItem managed via roles. So no role update here.
      void saved
      await onSaved()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'ذخیرهٔ منو ناموفق بود')
    } finally {
      setIsSaving(false)
    }
  }

  function toggleRole(id: string): void {
    setRoleIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <Modal title={item ? 'ویرایش منو' : 'افزودن منو'} onClose={onClose} className="max-w-xl">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">عنوان</label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">مسیر</label>
          <Input dir="ltr" value={path} onChange={(e) => setPath(e.target.value)} placeholder="/admin/..." />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">آیکون</label>
            <Input value={icon} onChange={(e) => setIcon(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">ترتیب</label>
            <Input type="number" value={String(sortOrder)} onChange={(e) => setSortOrder(Number(e.target.value))} />
          </div>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">والد</label>
          <Select value={parentId} onChange={(e) => setParentId(e.target.value)}>
            <option value="">بدون والد</option>
            {flatOptions.map((m) => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">مجوز موردنیاز</label>
          <Select value={requiredPermission} onChange={(e) => setRequiredPermission(e.target.value)}>
            <option value="">هیچ</option>
            {permissions.map((p) => (
              <option key={p.id} value={p.key}>{p.key}</option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">ناحیه</label>
          <Select value={area} onChange={(e) => setArea(e.target.value as 'Site' | 'Admin')}>
            <option value="Site">Site</option>
            <option value="Admin">Admin</option>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-foreground">وضعیت</label>
          <Select value={isActive ? 'active' : 'inactive'} onChange={(e) => setIsActive(e.target.value === 'active')}>
            <option value="active">فعال</option>
            <option value="inactive">غیرفعال</option>
          </Select>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={isSaving}>انصراف</Button>
          <Button onClick={() => void save()} disabled={isSaving || title.trim().length === 0}>
            {isSaving && <LoaderCircle className="size-4 animate-spin" />}
            {item ? 'ذخیرهٔ تغییرات' : 'ایجاد منو'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
