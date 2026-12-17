import test from 'node:test'
import assert from 'node:assert/strict'
import { formatUtcToTehran, utcDateOnlyTehran } from './jalali'

test('formatUtcToTehran returns non-empty for valid UTC', () => {
  const out = formatUtcToTehran('2024-01-01T00:00:00Z')
  assert.ok(out.length > 0)
})

test('formatUtcToTehran returns empty for invalid', () => {
  assert.equal(formatUtcToTehran('not-a-date'), '')
})

test('utcDateOnlyTehran omits time', () => {
  const out = utcDateOnlyTehran('2024-06-15T12:30:00Z')
  assert.ok(!out.includes(':'))
})
