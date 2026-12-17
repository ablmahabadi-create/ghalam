import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseTableQuery,
  buildTableQuery,
  serializeTableQuery,
  stableSort,
  paginate,
  isSensitiveKey,
  SENSITIVE_QUERY_KEYS,
  compareValues,
  normalizeTableQueryState,
} from './table-query'

test('parseTableQuery reads page/pageSize/sort/dir/search/filters', () => {
  const s = parseTableQuery('?page=2&pageSize=10&sort=name&dir=desc&secondarySort=id&search=foo&status=active', {
    pageSize: 25,
    allowedPageSizes: [10, 25, 50],
  })
  assert.equal(s.page, 2)
  assert.equal(s.pageSize, 10)
  assert.equal(s.sortKey, 'name')
  assert.equal(s.sortDir, 'desc')
  assert.equal(s.secondarySortKey, 'id')
  assert.equal(s.search, 'foo')
  assert.deepEqual(s.filters, { status: 'active' })
})

test('buildTableQuery round-trips through parseTableQuery', () => {
  const defaults = { page: 1, pageSize: 25, sortKey: null, sortDir: 'asc' as const, secondarySortKey: 'id', allowedPageSizes: [10, 25, 50] }
  const state = normalizeTableQueryState(
    { page: 3, pageSize: 50, sortKey: 'name', sortDir: 'asc', secondarySortKey: 'id', search: 'bar', filters: { status: 'inactive' } },
    defaults,
  )
  const qs = buildTableQuery(state, defaults).toString()
  const parsed = parseTableQuery(qs, defaults)
  assert.equal(parsed.page, state.page)
  assert.equal(parsed.pageSize, state.pageSize)
  assert.equal(parsed.sortKey, state.sortKey)
  assert.equal(parsed.sortDir, state.sortDir)
  assert.equal(parsed.secondarySortKey, state.secondarySortKey)
  assert.equal(parsed.search, state.search)
  assert.deepEqual(parsed.filters, state.filters)
})

test('buildTableQuery omits defaults to keep URL clean', () => {
  const defaults = { page: 1, pageSize: 25 }
  const state = normalizeTableQueryState({ page: 1, pageSize: 25, search: '' }, defaults)
  assert.equal(buildTableQuery(state, defaults).toString(), '')
})

test('stableSort applies primary then secondary key', () => {
  const rows = [
    { name: 'b', id: 2 },
    { name: 'a', id: 5 },
    { name: 'b', id: 1 },
    { name: 'a', id: 3 },
  ]
  const out = stableSort(rows, [{ key: 'name', dir: 'asc' }, { key: 'id', dir: 'asc' }], (r, k) => (r as any)[k])
  assert.deepEqual(out.map((r) => r.id), [3, 5, 1, 2])
})

test('stableSort desc reverses', () => {
  const rows = [{ v: 1 }, { v: 3 }, { v: 2 }]
  const out = stableSort(rows, [{ key: 'v', dir: 'desc' }], (r, k) => (r as any)[k])
  assert.deepEqual(out.map((r) => r.v), [3, 2, 1])
})

test('paginate slices and reports pageCount', () => {
  const items = [1, 2, 3, 4, 5]
  const r = paginate(items, 2, 2)
  assert.deepEqual(r.items, [3, 4])
  assert.equal(r.total, 5)
  assert.equal(r.page, 2)
  assert.equal(r.pageSize, 2)
  assert.equal(r.pageCount, 3)
})

test('paginate clamps out-of-range page', () => {
  const items = [1, 2, 3]
  const r = paginate(items, 99, 2)
  assert.equal(r.page, 2)
  assert.deepEqual(r.items, [3])
})

test('isSensitiveKey detects sensitive names case-insensitively', () => {
  assert.equal(isSensitiveKey('Password'), true)
  assert.equal(isSensitiveKey('access_token'), true)
  assert.equal(isSensitiveKey('status'), false)
  assert.ok(SENSITIVE_QUERY_KEYS.has('token'))
})

test('parseTableQuery drops sensitive params from filters', () => {
  const s = parseTableQuery('?page=1&password=secret&token=abc&status=active')
  assert.equal((s.filters as any).password, undefined)
  assert.equal((s.filters as any).token, undefined)
  assert.equal(s.filters.status, 'active')
})

test('compareValues handles numbers, strings, null', () => {
  assert.equal(compareValues(5, 10), -5)
  assert.equal(compareValues(null, 1) > 0, true)
  assert.equal(compareValues(1, null) < 0, true)
})

test('normalizeTableQueryState clamps pageSize to allowed list', () => {
  const s = normalizeTableQueryState({ pageSize: 999 }, { pageSize: 25, allowedPageSizes: [10, 25, 50] })
  assert.equal(s.pageSize, 25)
})

test('serializeTableQuery produces query string', () => {
  const state = normalizeTableQueryState({ page: 2, search: 'x' }, { page: 1, pageSize: 25 })
  assert.equal(serializeTableQuery(state, { page: 1, pageSize: 25 }), 'page=2&search=x')
})
