import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSearchQuery, isSearchNormalized } from './text-normalize'

test('normalizeSearchQuery unifies Arabic yeh/keh', () => {
  assert.equal(normalizeSearchQuery('تست ي ك'), 'تست ی ک')
})

test('normalizeSearchQuery converts Persian/Arabic digits', () => {
  assert.equal(normalizeSearchQuery('۱۲۳ ٤٥٦'), '123 456')
})

test('normalizeSearchQuery collapses spaces', () => {
  assert.equal(normalizeSearchQuery('  a   b  '), 'a b')
})

test('isSearchNormalized', () => {
  assert.equal(isSearchNormalized('تست ی ک'), true)
  assert.equal(isSearchNormalized('تست ي ك'), false)
})
