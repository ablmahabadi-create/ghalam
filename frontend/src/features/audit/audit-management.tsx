'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, LoaderCircle, X } from 'lucide-react'
import { apiGet, apiDownload, saveBlob } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS } from '@/lib/constants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/admin/data-table'
import { formatUtcToTehran } from '@/lib/admin/jalali'
import { useTableUrlState } from '@/hooks/use-table-url-state'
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

  const { state: urlState, setPartial: setUrlPartial } = useTableUrlState({
    page: 1,
    pageSize: 25,
    allowedPageSizes: PAGE_SIZES,
  })
  const page = urlState.page
  const pageSize = urlState.pageSize
  const operation = urlState.search
  const setOperation = (v: string) => setUrlPartial({ search: v })
  const setPage = (p: number) => setUrlPartial({ page: p })
  const setPageSize = (s: number) => setUrlPartial({ pageSize: s })

  const [outcome, setOutcome] = useState('')
  const [actor, setActor] = useState('')
  const [targetType, setTargetType] = useState('')
  const [correlationId, setCorrelationId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const [isExporting, setIsExporting] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)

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

  const columns = useMemo(
    () => [
      {
        key: 'occurredAtUtc',
        header: 'زمان (UTC)',
        sortable: true,
        render: (e: AuditLogEntry) => (
          <span className="text-xs text-muted-foreground" dir="ltr">
            {formatUtcToTehran(e.occurredAtUtc)}
          </span>
        ),
      },
      {
        key: 'actorUsername',
        header: 'عامل',
        render: (e: AuditLogEntry) => (
          <div>
            <div className="text-sm font-medium text-foreground">{e.actorUsername || '-'}</div>
            <div className="text-xs text-muted-foreground">{e.actorRole ?? ''}</div>
          </div>
        ),
      },
      {
        key: 'operation',
        header: 'عملیات',
        render: (e: AuditLogEntry) => <span className="text-sm text-foreground">{e.operation}</span>,
      },
      {
        key: 'targetType',
        header: 'هدف',
        render: (e: AuditLogEntry) => (
          <span className="text-xs text-muted-foreground">
            {e.targetType}
            {e.targetId ? `: ${e.targetId}` : ''}
          </span>
        ),
      },
      {
        key: 'outcome',
        header: 'نتیجه',
        render: (e: AuditLogEntry) => (
          <Badge
            variant={e.outcome === 'Success' ? 'success' : e.outcome === 'Denied' ? 'warning' : 'destructive'}
            appearance="ghost"
          >
            {e.outcome}
          </Badge>
        ),
      },
      {
        key: 'correlationId',
        header: 'Correlation',
        defaultVisible: false,
        render: (e: AuditLogEntry) => (
          <span className="text-xs text-muted-foreground" dir="ltr">
            {e.correlationId ?? ''}
          </span>
        ),
      },
    ],
    [],
  )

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
        <CardHeader className="flex-col items-stretch py-5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Select
              value={outcome}
              onChange={(e) => {
                setOutcome(e.target.value)
                setPage(1)
              }}
              className="w-full sm:w-32"
            >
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
          </div>
        </CardHeader>
      </Card>

      <div className="mt-4">
        <DataTable<AuditLogEntry>
          columns={columns}
          rows={items}
          getRowId={(e) => e.id}
          loading={isLoading}
          emptyMessage="رویدادی یافت نشد"
          searchValue={operation}
          onSearchChange={(v) => {
            setOperation(v)
            setPage(1)
          }}
          searchPlaceholder="عملیات"
          sortKey={null}
          onSortChange={() => {}}
          pagination={{
            page,
            pageSize,
            total: totalCount,
            pageSizes: PAGE_SIZES,
            onPageChange: (p) => setPage(p),
            onPageSizeChange: (s) => {
              setPageSize(s)
              setPage(1)
            },
          }}
          renderRowDetail={(e) => (
            <div className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
              <div>
                <span className="font-medium text-foreground">دلیل: </span>
                {e.reason ?? '-'}
              </div>
              <div className="sm:col-span-2">
                <span className="font-medium text-foreground">متادیتا: </span>
                <span dir="ltr">{e.metadataJson ?? '-'}</span>
              </div>
            </div>
          )}
          expandedId={expandedId}
          onExpandedChange={setExpandedId}
          preferenceKey="audit"
          filters={null}
        />
      </div>
    </div>
  )
}
