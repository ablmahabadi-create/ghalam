'use client'

import { useCallback, useMemo } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import {
  buildTableQuery,
  parseTableQuery,
  type TableQueryState,
  type TableQueryDefaults,
} from '@/lib/admin/table-query'
import { normalizeSearchQuery } from '@/lib/admin/text-normalize'

export interface UseTableUrlStateResult {
  state: TableQueryState
  setPartial: (partial: Partial<TableQueryState>) => void
  reset: () => void
}

export function useTableUrlState(defaults: TableQueryDefaults = {}): UseTableUrlStateResult {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const state = useMemo(
    () => parseTableQuery(searchParams?.toString() ?? '', defaults),
    [searchParams, defaults],
  )

  const replace = useCallback(
    (next: TableQueryState) => {
      const qs = buildTableQuery(next, defaults).toString()
      const url = qs ? `${pathname}?${qs}` : pathname
      router.replace(url, { scroll: false })
    },
    [router, pathname, defaults],
  )

  const setPartial = useCallback(
    (partial: Partial<TableQueryState>) => {
      const normalizedPartial =
        partial.search !== undefined ? { ...partial, search: normalizeSearchQuery(partial.search) } : partial
      const merged: TableQueryState = { ...state, ...normalizedPartial }
      // reset page to 1 when filters/search/pageSize/sort change
      if (
        partial.search !== undefined ||
        partial.filters !== undefined ||
        partial.pageSize !== undefined ||
        partial.sortKey !== undefined ||
        partial.sortDir !== undefined
      ) {
        if (partial.page === undefined) merged.page = 1
      }
      replace(normalizeState(merged, defaults))
    },
    [state, replace, defaults],
  )

  const reset = useCallback(() => {
    replace(
      parseTableQuery('', defaults),
    )
  }, [replace, defaults])

  return { state, setPartial, reset }
}

function normalizeState(state: TableQueryState, defaults: TableQueryDefaults): TableQueryState {
  // reuse parseTableQuery normalization by round-tripping through defaults
  const params = buildTableQuery(state, defaults)
  return parseTableQuery(params.toString(), defaults)
}
