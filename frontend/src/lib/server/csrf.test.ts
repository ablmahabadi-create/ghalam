import test from 'node:test'
import assert from 'node:assert/strict'
import { isMutationAllowed, isRequestOriginAllowed } from './csrf'

test('GET without origin is allowed', () => {
  assert.equal(isMutationAllowed('GET', null, null, 'app.example.com'), true)
})

test('POST with matching Origin is allowed', () => {
  assert.equal(isMutationAllowed('POST', 'https://app.example.com', null, 'app.example.com'), true)
})

test('POST with foreign Origin is rejected', () => {
  assert.equal(isMutationAllowed('POST', 'https://evil.example', null, 'app.example.com'), false)
})

test('POST with matching Referer and no Origin is allowed', () => {
  assert.equal(isMutationAllowed('POST', null, 'https://app.example.com/settings', 'app.example.com'), true)
})

test('POST with neither Origin nor Referer is rejected', () => {
  assert.equal(isMutationAllowed('POST', null, null, 'app.example.com'), false)
})

test('POST with different port in Origin is rejected', () => {
  assert.equal(isMutationAllowed('POST', 'https://app.example.com:8443', null, 'app.example.com'), false)
})

test('DELETE without host is rejected', () => {
  assert.equal(isMutationAllowed('DELETE', 'https://app.example.com', null, null), false)
})

test('request helper accepts x-forwarded-host', () => {
  const headers = new Headers({
    origin: 'https://app.example.com',
    host: 'internal:3000',
    'x-forwarded-host': 'app.example.com',
  })
  assert.equal(isRequestOriginAllowed({ method: 'PUT', headers }), true)
})

test('request helper rejects cross-site POST', () => {
  const headers = new Headers({
    origin: 'https://evil.example',
    host: 'app.example.com',
  })
  assert.equal(isRequestOriginAllowed({ method: 'POST', headers }), false)
})
