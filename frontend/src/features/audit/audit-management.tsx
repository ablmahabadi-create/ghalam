'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, LoaderCircle, Search, X } from 'lucide-react'
import { apiGet, apiDownload, saveBlob } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardFooter, CardHeader, CardTable } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { AuditLogEntry, PagedAuditResult } from './audit-types'

const PAGE_SIZES = [10, 25, 50, 100]
const OUTCOMES = ['Success', 'Denied', 'Failed']

export function AuditManagement() {
  const { hasPermission } = useAuth()
  const canView = hasPermission(PERMISSIONS.auditView)
  const canExport = hasPermission(PERMISSIONS.auditExport)

  const [result, setResult] = useState<PagedAuditResult | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [operation, setOperation] = useState('')
  const [outcome, setOutcome] = useState('')
  const [actor, setActor] = useState('')
  const [targetType, setTargetType] = useState('')
  const [correlationId, setCorrelationId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const [isExporting, setIsExporting] = useState(false)

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams()
    params.set('page', String(page))
    params.set('pageSize', String(pageSize))
    if (operation.trim()) params.set('operation', operation.trim())
    if (outcome.trim()) params.set('outcome', outcome.trim())
    if (actor.trim()) params.set('actorUsername', actor.trim())
    if (targetType.trim()) params.set('targetType', targetType.trim())
    if (correlationId.trim()) params.set('correlationId', correlationId.trim())
    if (from.trim()) params.set('fromUtc', new Date(from).toISOString())
    if (to.trim()) params.set('toUtc', new Date(to).toISOString())
    return `/api/admin/audit?${params.toString()}`
  }, [page, pageSize, operation, outcome, actor, targetType, correlationId, from, to])

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const data = await apiGet<PagedAuditResult>(buildQuery())
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'بارگذاری لاگ‌ها ناموفق بود')
    } finally {
      setIsLoading(false)
    }
  }, [buildQuery])

  useEffect(() => {
    if (canView) void load()
    else setIsLoading(false)
  }, [canView, load])

  const items = result?.items ?? []
  const totalCount = result?.totalCount ?? 0
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize))

  async function handleExport(): Promise<void> {
    if (!canExport) return
    setIsExporting(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (operation.trim()) params.set('operation', operation.trim())
      if (outcome.trim()) params.set('outcome', outcome.trim())
      if (actor.trim()) params.set('actorUsername', actor.trim())
      if (targetType.trim()) params.set('targetType', targetType.trim())
      if (correlationId.trim()) params.set('correlationId', correlationId.trim())
      if (from.trim()) params.set('fromUtc', new Date(from).toISOString())
      if (to.trim()) params.set('toUtc', new Date(to).toISOString())
      const url = `/api/admin/audit/export${params.toString() ? '?' + params.toString() : ''}`
      const { blob, fileName } = await apiDownload(url, 'audit-log.csv')
      saveBlob(blob, fileName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خروجی گرفتن ناموفق بود')
    } finally {
      setIsExporting(false)
    }
  }

  if (!canView) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center text-card-foreground">
        <h1 className="text-lg font-semibold text-foreground">دسترسی ندارید</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          شما مجوز «Audit.View» برای مشاهدهٔ این صفحه را ندارید.
        </p>
      </div>
    )
  }

  return (
    <div>
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="space-y-0.5">
              <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                لاگ‌های حسابرسی
              </h1>
              <p className="text-xs text-muted-foreground">فقط خواندنی — هیچ ویرایش یا حذفی ممکن نیست.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canExport && (
              <Button onClick={() => void handleExport()} disabled={isExporting || isLoading}>
                {isExporting && <LoaderCircle className="size-4 animate-spin" />}
                <Download className="size-4" />
                خروجی CSV
              </Button>
            )}
            <span className="rounded-full border border-border bg-muted/50 px-3 py-1 text-xs text-muted-foreground">
              {totalCount} رویداد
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
            <Input
              placeholder="عملیات"
              value={operation}
              onChange={(e) => setOperation(e.target.value)}
              className="w-full sm:w-36"
            />
            <Select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="w-full sm:w-32">
              <option value="">همهٔ نتایج</option>
              {OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </Select>
            <Input
              placeholder="کاربر"
              value={actor}
              onChange={(e) => setActor(e.target.value)}
              className="w-full sm:w-32"
            />
            <Input
              placeholder="نوع هدف"
              value={targetType}
              onChange={(e) => setTargetType(e.target.value)}
              className="w-full sm:w-32"
            />
            <Input
              placeholder="Correlation ID"
              value={correlationId}
              onChange={(e) => setCorrelationId(e.target.value)}
              className="w-full sm:w-40"
            />
            <Input
              type="datetime-local"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full sm:w-44"
            />
            <Input
              type="datetime-local"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="w-full sm:w-44"
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setOperation('')
                setOutcome('')
                setActor('')
                setTargetType('')
                setCorrelationId('')
                setFrom('')
                setTo('')
                setPage(1)
              }}
            >
              پاک‌کردن
            </Button>
            <Button onClick={() => { setPage(1); void load() }} disabled={isLoading}>
              <Search className="size-4" />
              اعمال فیلتر
            </Button>
          </div>
        </CardHeader>

        <CardTable className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="h-10 px-4 text-start font-normal text-accent-foreground">زمان (UTC)</th>
                <th className="h-10 px-4 text-start font-normal text-accent-foreground">عامل</th>
                <th className="h-10 px-4 text-start font-normal text-accent-foreground">عملیات</th>
                <th className="h-10 px-4 text-start font-normal text-accent-foreground">هدف</th>
                <th className="h-10 px-4 text-start font-normal text-accent-foreground">نتیجه</th>
                <th className="h-10 px-4 text-start font-normal text-accent-foreground">Correlation</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Spinner className="mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                    رویدادی یافت نشد
                  </td>
                </tr>
              ) : (
                items.map((entry) => (
                  <tr key={entry.id} className="border-b border-border transition-colors last:border-0 hover:bg-muted/40">
                    <td className="px-4 py-3 text-xs text-muted-foreground" dir="ltr">
                      {new Date(entry.occurredAtUtc).toLocaleString('fa-IR', { timeZone: 'UTC' })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-sm font-medium text-foreground">{entry.actorUsername || '-'}</div>
                      <div className="text-xs text-muted-foreground">{entry.actorRole ?? ''}</div>
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground">{entry.operation}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {entry.targetType}
                      {entry.targetId ? `: ${entry.targetId}` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={entry.outcome === 'Success' ? 'success' : entry.outcome === 'Denied' ? 'warning' : 'destructive'} appearance="ghost">
                        {entry.outcome}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground" dir="ltr">
                      {entry.correlationId ?? ''}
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
              onChange={(e) => {
                setPageSize(Number(e.target.value))
                setPage(1)
              }}
              className="w-fit"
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
              {totalCount === 0 ? 0 : (page - 1) * pageSize + 1} - {Math.min(totalCount, page * pageSize)} از {totalCount}
            </span>
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={page <= 1}
                onClick={() => setPage((v) => Math.max(1, v - 1))}
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={page >= pageCount}
                onClick={() => setPage((v) => Math.min(pageCount, v + 1))}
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
