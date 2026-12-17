// Pure helpers for the shared admin table (ADM-041).
// No browser/React dependencies: safe to import in tests and SSR.

export type SortDirection = 'asc' | 'desc'

export interface SortSpec {
  key: string
  dir: SortDirection
}

export interface TableQueryState {
  page: number // 1-based
  pageSize: number
  sortKey: string | null
  sortDir: SortDirection
  secondarySortKey: string | null
  search: string
  filters: Record<string, string>
}

export interface TableQueryDefaults {
  page?: number
  pageSize?: number
  sortKey?: string | null
  sortDir?: SortDirection
  secondarySortKey?: string | null
  search?: string
  filters?: Record<string, string>
  allowedPageSizes?: number[]
}

// Keys that must never be persisted to the URL (sensitive).
export const SENSITIVE_QUERY_KEYS: ReadonlySet<string> = new Set([
  'password',
  'passwd',
  'token',
  'access_token',
  'refresh_token',
  'secret',
  'api_key',
  'apikey',
  'cookie',
  'authorization',
  'body',
  'raw_body',
])

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_QUERY_KEYS.has(key.toLowerCase())
}

function clampNumber(value: unknown, fallback: number, min = 1): number {
  const n = typeof value === 'string' ? Number(value) : (value as number)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.floor(n))
}

function normalizeFilters(input: Record<string, string> | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!input) return out
  for (const [k, v] of Object.entries(input)) {
    if (isSensitiveKey(k)) continue
    if (v === null || v === undefined) continue
    const s = String(v).trim()
    if (s !== '') out[k] = s
  }
  return out
}

export function normalizeTableQueryState(
  raw: Partial<TableQueryState>,
  defaults: TableQueryDefaults = {},
): TableQueryState {
  const allowed = defaults.allowedPageSizes
  let pageSize = clampNumber(raw.pageSize ?? defaults.pageSize ?? 25, defaults.pageSize ?? 25, 1)
  if (allowed && allowed.length > 0 && !allowed.includes(pageSize)) {
    pageSize =
      defaults.pageSize !== undefined && allowed.includes(defaults.pageSize)
        ? defaults.pageSize
        : (allowed[0] ?? 25)
  }
  const filters = normalizeFilters({ ...(defaults.filters ?? {}), ...(raw.filters ?? {}) })
  return {
    page: clampNumber(raw.page ?? defaults.page ?? 1, defaults.page ?? 1, 1),
    pageSize,
    sortKey: raw.sortKey !== undefined ? raw.sortKey : (defaults.sortKey ?? null),
    sortDir: raw.sortDir ?? defaults.sortDir ?? 'asc',
    secondarySortKey:
      raw.secondarySortKey !== undefined ? raw.secondarySortKey : (defaults.secondarySortKey ?? null),
    search: (raw.search ?? defaults.search ?? '').trim(),
    filters,
  }
}

export function parseTableQuery(
  source: URLSearchParams | Record<string, string> | string,
  defaults: TableQueryDefaults = {},
): TableQueryState {
  const params =
    typeof source === 'string'
      ? new URLSearchParams(source.startsWith('?') ? source.slice(1) : source)
      : source instanceof URLSearchParams
        ? source
        : new URLSearchParams(
            Object.entries(source).map(([k, v]) => [k, String(v)]),
          )

  const filters: Record<string, string> = { ...(defaults.filters ?? {}) }
  for (const [k, v] of params.entries()) {
    if (isSensitiveKey(k)) continue
    if (['page', 'pageSize', 'sort', 'dir', 'secondarySort', 'search', 'q'].includes(k)) continue
    if (v.trim() !== '') filters[k] = v.trim()
  }

  const sortRaw = params.get('sort')
  const dirRaw = params.get('dir')
  const secondaryRaw = params.get('secondarySort')

  return normalizeTableQueryState(
    {
      page: params.has('page') ? Number(params.get('page')) : undefined,
      pageSize: params.has('pageSize') ? Number(params.get('pageSize')) : undefined,
      sortKey: params.has('sort') ? (sortRaw === '' ? null : sortRaw) : undefined,
      sortDir: dirRaw === 'desc' ? 'desc' : dirRaw === 'asc' ? 'asc' : undefined,
      secondarySortKey: params.has('secondarySort') ? (secondaryRaw === '' ? null : secondaryRaw) : undefined,
      search: params.get('search') ?? params.get('q') ?? undefined,
      filters,
    },
    defaults,
  )
}

export function buildTableQuery(state: TableQueryState, defaults: TableQueryDefaults = {}): URLSearchParams {
  const params = new URLSearchParams()
  const dPage = defaults.page ?? 1
  const dPageSize = defaults.pageSize ?? state.pageSize
  const dSortKey = defaults.sortKey ?? null
  const dSortDir = defaults.sortDir ?? 'asc'
  const dSecondary = defaults.secondarySortKey ?? null
  const dSearch = (defaults.search ?? '').trim()
  const dFilters = normalizeFilters(defaults.filters)

  if (state.page !== dPage) params.set('page', String(state.page))
  if (state.pageSize !== dPageSize) params.set('pageSize', String(state.pageSize))
  if (state.sortKey !== dSortKey) {
    if (state.sortKey === null) params.set('sort', '')
    else if (state.sortKey) params.set('sort', state.sortKey)
  } else if (state.sortDir !== dSortDir && state.sortKey) {
    // keep dir only when sort present
  }
  if (state.sortKey && state.sortDir !== dSortDir) params.set('dir', state.sortDir)
  if (state.secondarySortKey !== dSecondary) {
    if (state.secondarySortKey === null) params.set('secondarySort', '')
    else if (state.secondarySortKey) params.set('secondarySort', state.secondarySortKey)
  }
  if (state.search.trim() !== dSearch) params.set('search', state.search.trim())
  for (const [k, v] of Object.entries(state.filters)) {
    if (isSensitiveKey(k)) continue
    if ((dFilters[k] ?? '') === v) continue
    params.set(k, v)
  }
  return params
}

export function serializeTableQuery(state: TableQueryState, defaults?: TableQueryDefaults): string {
  return buildTableQuery(state, defaults).toString()
}

export function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return a === b ? 0 : a ? 1 : -1
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime()
  const sa = String(a)
  const sb = String(b)
  // numeric-aware comparison for strings
  const na = Number(sa)
  const nb = Number(sb)
  if (!Number.isNaN(na) && !Number.isNaN(nb) && sa.trim() !== '' && sb.trim() !== '') {
    return na - nb
  }
  return sa.localeCompare(sb, 'fa', { numeric: true, sensitivity: 'base' })
}

export function stableSort<T>(
  items: readonly T[],
  specs: SortSpec[],
  getter: (item: T, key: string) => unknown,
): T[] {
  const arr = items.slice()
  if (specs.length === 0) return arr
  arr.sort((a, b) => {
    for (const spec of specs) {
      const cmp = compareValues(getter(a, spec.key), getter(b, spec.key))
      if (cmp !== 0) return spec.dir === 'asc' ? cmp : -cmp
    }
    return 0
  })
  return arr
}

export interface PaginatedResult<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  pageCount: number
}

export function paginate<T>(items: readonly T[], page: number, pageSize: number): PaginatedResult<T> {
  const safePageSize = pageSize > 0 ? pageSize : 1
  const total = items.length
  const pageCount = Math.max(1, Math.ceil(total / safePageSize))
  const safePage = Math.min(Math.max(1, page), pageCount)
  const start = (safePage - 1) * safePageSize
  return {
    items: items.slice(start, start + safePageSize),
    total,
    page: safePage,
    pageSize: safePageSize,
    pageCount,
  }
}

export function sanitizeUrlState(input: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(input)) {
    if (isSensitiveKey(k)) continue
    if (v === null || v === undefined) continue
    const s = String(v).trim()
    if (s === '') continue
    out[k] = s
  }
  return out
}
