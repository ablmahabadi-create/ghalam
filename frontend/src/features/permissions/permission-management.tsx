'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, KeyRound, Search, X } from 'lucide-react'
import { apiGet } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardFooter, CardHeader, CardTable } from '@/components/ui/card'
import type { AdminPermission } from '@/features/users/types'

const PAGE_SIZES = [10, 25, 50, 100]

/** فهرست مجوزهای سامانه با چیدمان مترونیک. */
export function PermissionManagement() {
  const { hasPermission } = useAuth()
  const canView = hasPermission(PERMISSIONS.rolesManage)

  const [permissions, setPermissions] = useState<AdminPermission[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [groupFilter, setGroupFilter] = useState('all')
  const [pageIndex, setPageIndex] = useState(0)
  const [pageSize, setPageSize] = useState(10)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      setPermissions(await apiGet<AdminPermission[]>('/api/admin/permissions'))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری مجوزها ناموفق بود')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (canView) void load()
    else setIsLoading(false)
  }, [canView, load])

  const groups = useMemo(
    () => [...new Set(permissions.map((permission) => permission.group))],
    [permissions],
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return permissions.filter((permission) => {
      const matchesSearch =
        query.length === 0 ||
        permission.key.toLowerCase().includes(query) ||
        (permission.description ?? '').toLowerCase().includes(query)
      const matchesGroup = groupFilter === 'all' || permission.group === groupFilter
      return matchesSearch && matchesGroup
    })
  }, [permissions, search, groupFilter])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(pageIndex, pageCount - 1)
  const pageItems = filtered.slice(safePage * pageSize, safePage * pageSize + pageSize)
  const from = filtered.length === 0 ? 0 : safePage * pageSize + 1
  const to = Math.min(filtered.length, (safePage + 1) * pageSize)

  useEffect(() => {
    setPageIndex(0)
  }, [search, groupFilter, pageSize])

  if (!canView) {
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
              <KeyRound className="size-5" />
            </span>
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                مجوزها
              </h1>
              <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href="/admin" className="transition-colors hover:text-primary">
                  داشبورد
                </Link>
                <ChevronLeft className="size-3" />
                <span>مجوزها</span>
              </nav>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="rounded-full border border-border bg-muted/50 px-3 py-1">
              {filtered.length} مجوز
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
              placeholder="جستجوی مجوزها"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') setSearch(searchInput)
              }}
              disabled={isLoading}
              className="w-full ps-9 pe-8 sm:w-64"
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
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
            disabled={isLoading}
            className="w-full sm:w-40"
            aria-label="فیلتر بر اساس گروه"
          >
            <option value="all">همهٔ گروه‌ها</option>
            {groups.map((group) => (
              <option key={group} value={group}>
                {group}
              </option>
            ))}
          </Select>
        </CardHeader>

        <CardTable className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">مجوز</th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">گروه</th>
                <th className="h-10 px-5 text-start font-normal text-accent-foreground">
                  توضیحات
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="px-5 py-12 text-center">
                    <Spinner className="mx-auto" />
                  </td>
                </tr>
              ) : pageItems.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-12 text-center text-muted-foreground">
                    مجوزی یافت نشد
                  </td>
                </tr>
              ) : (
                pageItems.map((permission) => (
                  <tr
                    key={permission.id}
                    className="border-b border-border transition-colors last:border-0 hover:bg-muted/40"
                  >
                    <td className="px-5 py-3 text-sm font-medium text-foreground" dir="ltr">
                      <span className="text-start">{permission.key}</span>
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant="secondary">{permission.group}</Badge>
                    </td>
                    <td className="px-5 py-3 text-sm text-muted-foreground">
                      {permission.description || '-'}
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
    </div>
  )
}
