'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Columns3,
  LoaderCircle,
  Search,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui/dropdown'
import { cn } from '@/lib/utils'
import { loadAdminPreferences, saveAdminPreferences } from '@/lib/admin/preferences'
import type { SortDirection } from '@/lib/admin/table-query'
import { normalizeSearchQuery } from '@/lib/admin/text-normalize'

export interface ColumnDef<T> {
  key: string
  header: string
  render: (row: T) => ReactNode
  sortable?: boolean
  defaultVisible?: boolean
  className?: string
}

export interface BulkResult {
  id: string
  ok: boolean
  message?: string
}

export interface BulkAction<T> {
  id: string
  label: string
  variant?: 'default' | 'destructive'
  preview?: (selected: T[]) => string
  execute: (selected: T[]) => Promise<BulkResult[]>
  confirmLabel?: string
  confirm?: boolean
}

export interface DataTablePagination {
  page: number // 1-based
  pageSize: number
  total: number
  pageSizes?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[]
  rows: T[]
  getRowId: (row: T) => string
  loading?: boolean
  emptyMessage?: string

  // search
  searchValue?: string
  onSearchChange?: (value: string) => void
  searchPlaceholder?: string
  searchDebounceMs?: number

  // sort
  sortKey?: string | null
  sortDir?: SortDirection
  onSortChange?: (key: string, dir: SortDirection) => void
  secondarySortLabel?: string

  // pagination
  pagination?: DataTablePagination

  // selection + bulk
  selectable?: boolean
  selectedIds?: Set<string>
  onSelectionChange?: (ids: Set<string>) => void
  bulkActions?: BulkAction<T>[]

  // row detail
  renderRowDetail?: (row: T) => ReactNode
  expandedId?: string | null
  onExpandedChange?: (id: string | null) => void

  // slots
  filters?: ReactNode
  toolbarRight?: ReactNode

  // column visibility (controlled optional)
  columnVisibility?: Record<string, boolean>
  onColumnVisibilityChange?: (next: Record<string, boolean>) => void

  // optional per-table preference persistence key (ADM-044)
  preferenceKey?: string
}

function defaultVisibility(cols: ColumnDef<any>[]): Record<string, boolean> {
  const out: Record<string, boolean> = {}
  for (const c of cols) out[c.key] = c.defaultVisible !== false
  return out
}

export function DataTable<T>({
  columns,
  rows,
  getRowId,
  loading = false,
  emptyMessage = 'موردی یافت نشد',
  searchValue,
  onSearchChange,
  searchPlaceholder = 'جستجو...',
  searchDebounceMs = 300,
  sortKey,
  sortDir = 'asc',
  onSortChange,
  secondarySortLabel,
  pagination,
  selectable = false,
  selectedIds,
  onSelectionChange,
  bulkActions,
  renderRowDetail,
  expandedId,
  onExpandedChange,
  filters,
  toolbarRight,
  columnVisibility,
  onColumnVisibilityChange,
  preferenceKey,
}: DataTableProps<T>) {
  // internal search input with debounce
  const [inputValue, setInputValue] = useState(searchValue ?? '')
  useEffect(() => {
    setInputValue(searchValue ?? '')
  }, [searchValue])
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!onSearchChange) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      onSearchChange(normalizeSearchQuery(inputValue))
    }, searchDebounceMs)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [inputValue, onSearchChange, searchDebounceMs])

  // column visibility internal fallback
  const [internalVis, setInternalVis] = useState<Record<string, boolean>>(() =>
    defaultVisibility(columns),
  )
  const vis = columnVisibility ?? internalVis
  const setVis = useCallback(
    (next: Record<string, boolean>) => {
      if (onColumnVisibilityChange) onColumnVisibilityChange(next)
      else setInternalVis(next)
    },
    [onColumnVisibilityChange],
  )
  useEffect(() => {
    // ensure new columns have default visibility
    setVis({ ...defaultVisibility(columns), ...vis })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns.length])

  // ADM-044: load persisted column visibility from server preferences.
  useEffect(() => {
    if (!preferenceKey) return
    let cancelled = false
    loadAdminPreferences()
      .then((prefs) => {
        if (cancelled) return
        const key = `table:${preferenceKey}:columns`
        const stored = prefs[key]
        if (stored && typeof stored === 'object') {
          setVis({ ...defaultVisibility(columns), ...(stored as Record<string, boolean>) })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferenceKey])

  // ADM-044: persist column visibility changes (debounced).
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!preferenceKey) return
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    saveTimerRef.current = setTimeout(() => {
      loadAdminPreferences()
        .then((prefs) => {
          prefs[`table:${preferenceKey}:columns`] = vis
          return saveAdminPreferences(prefs)
        })
        .catch(() => {})
    }, 600)
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vis, preferenceKey])

  const visibleColumns = useMemo(() => columns.filter((c) => vis[c.key] !== false), [columns, vis])

  const selected = selectedIds ?? new Set<string>()
  const setSelected = useCallback(
    (next: Set<string>) => {
      onSelectionChange?.(next)
    },
    [onSelectionChange],
  )

  const allSelected = rows.length > 0 && rows.every((r) => selected.has(getRowId(r)))
  const someSelected = rows.some((r) => selected.has(getRowId(r))) && !allSelected

  function toggleAll() {
    if (allSelected) {
      const next = new Set(selected)
      for (const r of rows) next.delete(getRowId(r))
      setSelected(next)
    } else {
      const next = new Set(selected)
      for (const r of rows) next.add(getRowId(r))
      setSelected(next)
    }
  }

  function toggleRow(id: string) {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  // bulk action modal state
  const [bulkOpen, setBulkOpen] = useState(false)
  const [activeBulk, setActiveBulk] = useState<BulkAction<T> | null>(null)
  const [bulkResults, setBulkResults] = useState<BulkResult[] | null>(null)
  const [bulkRunning, setBulkRunning] = useState(false)

  const selectedRows = useMemo(
    () => rows.filter((r) => selected.has(getRowId(r))),
    [rows, selected, getRowId],
  )

  async function runBulk(action: BulkAction<T>) {
    setActiveBulk(action)
    setBulkResults(null)
    setBulkOpen(true)
    if (!action.confirm) {
      await executeBulk(action)
    }
  }

  async function executeBulk(action: BulkAction<T>) {
    setBulkRunning(true)
    try {
      const res = await action.execute(selectedRows)
      setBulkResults(res)
    } catch (err) {
      setBulkResults([{ id: '*', ok: false, message: err instanceof Error ? err.message : 'خطا' }])
    } finally {
      setBulkRunning(false)
    }
  }

  function handleSort(key: string) {
    if (!onSortChange) return
    if (sortKey === key) {
      onSortChange(key, sortDir === 'asc' ? 'desc' : 'asc')
    } else {
      onSortChange(key, 'asc')
    }
  }

  const pageCount = pagination
    ? Math.max(1, Math.ceil(pagination.total / (pagination.pageSize || 1)))
    : 1

  return (
    <div className="space-y-3">
      {/* toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          {onSearchChange && (
            <div className="relative w-full sm:w-64">
              <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={searchPlaceholder}
                className="ps-9 pe-8"
                aria-label="جستجو"
              />
              {inputValue && (
                <button
                  type="button"
                  aria-label="پاک‌کردن"
                  onClick={() => setInputValue('')}
                  className="absolute end-1.5 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          )}
          {filters}
        </div>
        <div className="flex items-center gap-2">
          {toolbarRight}
          <Dropdown
            align="end"
            trigger={
              <span className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-accent-foreground transition-colors hover:bg-accent">
                <Columns3 className="size-4" />
                ستون‌ها
              </span>
            }
          >
            {columns.map((c) => (
              <label
                key={c.key}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-xs transition-colors hover:bg-accent"
                onClick={(e) => e.stopPropagation()}
              >
                <span>{c.header}</span>
                <input
                  type="checkbox"
                  checked={vis[c.key] !== false}
                  onChange={(e) => {
                    setVis({ ...vis, [c.key]: e.target.checked })
                  }}
                  className="accent-primary"
                />
              </label>
            ))}
          </Dropdown>
        </div>
      </div>

      {/* bulk action bar */}
      {selectable && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2">
          <span className="text-xs text-muted-foreground">{selected.size} انتخاب‌شده</span>
          {bulkActions?.map((a) => (
            <Button
              key={a.id}
              size="sm"
              variant={a.variant === 'destructive' ? 'danger' : 'secondary'}
              onClick={() => void runBulk(a)}
              disabled={bulkRunning}
            >
              {a.label}
            </Button>
          ))}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelected(new Set())}
          >
            لغو
          </Button>
        </div>
      )}

      {/* table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-start text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              {selectable && (
                <th className="h-10 w-10 px-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected
                    }}
                    onChange={toggleAll}
                    aria-label="انتخاب همه"
                    className="accent-primary"
                  />
                </th>
              )}
              {renderRowDetail && <th className="h-10 w-10 px-3" />}
              {visibleColumns.map((c) => (
                <th
                  key={c.key}
                  className={cn(
                    'h-10 px-4 text-start font-normal text-accent-foreground',
                    c.sortable && onSortChange && 'cursor-pointer select-none',
                    c.className,
                  )}
                  onClick={() => {
                    if (c.sortable && onSortChange) handleSort(c.key)
                  }}
                  aria-sort={
                    sortKey === c.key ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'
                  }
                >
                  <span className="inline-flex items-center gap-1">
                    {c.header}
                    {c.sortable && onSortChange && sortKey === c.key && (
                      sortDir === 'asc' ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={visibleColumns.length + (selectable ? 1 : 0) + (renderRowDetail ? 1 : 0)} className="px-4 py-12 text-center">
                  <LoaderCircle className="mx-auto size-5 animate-spin text-muted-foreground" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + (selectable ? 1 : 0) + (renderRowDetail ? 1 : 0)} className="px-4 py-12 text-center text-muted-foreground">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const id = getRowId(row)
                const isExpanded = expandedId === id
                return (
                  <>
                    <tr
                      key={id}
                      className={cn(
                        'border-b border-border transition-colors last:border-0 hover:bg-muted/40',
                        isExpanded && 'bg-muted/30',
                      )}
                    >
                      {selectable && (
                        <td className="px-3 py-3">
                          <input
                            type="checkbox"
                            checked={selected.has(id)}
                            onChange={() => toggleRow(id)}
                            aria-label={`انتخاب ${id}`}
                            className="accent-primary"
                          />
                        </td>
                      )}
                      {renderRowDetail && (
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => onExpandedChange?.(isExpanded ? null : id)}
                            aria-label={isExpanded ? 'بستن جزئیات' : 'نمایش جزئیات'}
                            className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                          >
                            {isExpanded ? <ChevronDown className="size-4" /> : <ChevronLeft className="size-4" />}
                          </button>
                        </td>
                      )}
                      {visibleColumns.map((c) => (
                        <td key={c.key} className={cn('px-4 py-3', c.className)}>
                          {c.render(row)}
                        </td>
                      ))}
                    </tr>
                    {renderRowDetail && isExpanded && (
                      <tr key={`${id}-detail`} className="border-b border-border bg-muted/20">
                        <td colSpan={visibleColumns.length + (selectable ? 1 : 0) + 1} className="px-4 py-4">
                          {renderRowDetail(row)}
                        </td>
                      </tr>
                    )}
                  </>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* pagination */}
      {pagination && (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-muted-foreground">تعداد در صفحه</span>
            <Select
              value={String(pagination.pageSize)}
              onChange={(e) => pagination.onPageSizeChange(Number(e.target.value))}
              className="w-fit"
              aria-label="تعداد سطر در صفحه"
            >
              {(pagination.pageSizes ?? [10, 25, 50]).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            {secondarySortLabel && (
              <Badge variant="secondary" appearance="ghost">
                ترتیب دوم: {secondarySortLabel}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-sm text-muted-foreground">
              {pagination.total === 0
                ? 0
                : (pagination.page - 1) * pagination.pageSize + 1}{' '}
              - {Math.min(pagination.total, pagination.page * pagination.pageSize)} از{' '}
              {pagination.total}
            </span>
            <div className="flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={pagination.page <= 1}
                onClick={() => pagination.onPageChange(Math.max(1, pagination.page - 1))}
                aria-label="صفحهٔ قبل"
              >
                <ChevronRight className="size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                disabled={pagination.page >= pageCount}
                onClick={() => pagination.onPageChange(Math.min(pageCount, pagination.page + 1))}
                aria-label="صفحهٔ بعد"
              >
                <ChevronLeft className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* bulk modal */}
      {bulkOpen && activeBulk && (
        <Modal title={activeBulk.label} onClose={() => { if (!bulkRunning) setBulkOpen(false) }}>
          <div className="space-y-4">
            {!bulkResults && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {activeBulk.preview
                    ? activeBulk.preview(selectedRows)
                    : `${selectedRows.length} ردیف انتخاب شده است.`}
                </p>
                {activeBulk.confirm !== false && (
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={() => setBulkOpen(false)} disabled={bulkRunning}>
                      انصراف
                    </Button>
                    <Button
                      variant={activeBulk.variant === 'destructive' ? 'danger' : 'primary'}
                      onClick={() => void executeBulk(activeBulk)}
                      disabled={bulkRunning}
                    >
                      {bulkRunning && <LoaderCircle className="size-4 animate-spin" />}
                      تأیید
                    </Button>
                  </div>
                )}
              </div>
            )}
            {bulkResults && (
              <div className="space-y-3">
                <div className="max-h-60 overflow-y-auto rounded-md border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border bg-muted/40">
                        <th className="px-3 py-2 text-start">ردیف</th>
                        <th className="px-3 py-2 text-start">نتیجه</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkResults.map((r, i) => (
                        <tr key={i} className="border-b border-border last:border-0">
                          <td className="px-3 py-2" dir="ltr">{r.id}</td>
                          <td className="px-3 py-2">
                            <span className={r.ok ? 'text-success' : 'text-destructive'}>
                              {r.ok ? 'موفق' : 'ناموفق'}{r.message ? ` — ${r.message}` : ''}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end">
                  <Button onClick={() => setBulkOpen(false)}>بستن</Button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
