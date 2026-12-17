import test from 'node:test'
import assert from 'node:assert/strict'
import {
  validateField,
  validateForm,
  hasErrors,
  parseServerErrors,
  isDirty,
  classifyStatus,
} from './form-validation'

test('validateField required', () => {
  assert.equal(validateField('', { rules: [{ type: 'required' }] }), 'این فیلد الزامی است')
  assert.equal(validateField('x', { rules: [{ type: 'required' }] }), null)
})

test('validateField minLength/maxLength', () => {
  assert.equal(validateField('ab', { rules: [{ type: 'minLength', value: 3 }] }), 'حداقل 3 کاراکتر')
  assert.equal(validateField('abcd', { rules: [{ type: 'minLength', value: 3 }] }), null)
  assert.equal(validateField('abcde', { rules: [{ type: 'maxLength', value: 4 }] }), 'حداکثر 4 کاراکتر')
})

test('validateField email', () => {
  assert.equal(validateField('bad', { rules: [{ type: 'email' }] }), 'ایمیل نامعتبر است')
  assert.equal(validateField('a@b.com', { rules: [{ type: 'email' }] }), null)
  assert.equal(validateField('', { rules: [{ type: 'email' }] }), null)
})

test('validateField pattern', () => {
  assert.equal(validateField('abc', { rules: [{ type: 'pattern', value: /^\d+$/ }] }), 'فرمت نامعتبر است')
  assert.equal(validateField('123', { rules: [{ type: 'pattern', value: /^\d+$/ }] }), null)
})

test('validateField custom', () => {
  assert.equal(
    validateField('x', { rules: [{ type: 'custom', validate: (v) => (v === 'x' ? 'no x' : null) }] }),
    'no x',
  )
})

test('validateForm aggregates errors', () => {
  const errs = validateForm({ username: '', email: 'bad' }, {
    username: { rules: [{ type: 'required' }] },
    email: { rules: [{ type: 'email' }] },
  })
  assert.deepEqual(errs, { username: 'این فیلد الزامی است', email: 'ایمیل نامعتبر است' })
  assert.equal(hasErrors(errs), true)
  assert.equal(hasErrors({}), false)
})

test('parseServerErrors asp.net errors', () => {
  const r = parseServerErrors({ errors: { username: ['taken'] } })
  assert.deepEqual(r.fieldErrors, { username: 'taken' })
  assert.equal(r.formError, null)
})

test('parseServerErrors problem details', () => {
  const r = parseServerErrors({ detail: 'conflict happened' })
  assert.deepEqual(r.fieldErrors, {})
  assert.equal(r.formError, 'conflict happened')
})

test('parseServerErrors string', () => {
  const r = parseServerErrors('boom')
  assert.equal(r.formError, 'boom')
})

test('isDirty compares values', () => {
  assert.equal(isDirty({ a: 1 }, { a: 1 }), false)
  assert.equal(isDirty({ a: 1 }, { a: 2 }), true)
  assert.equal(isDirty({ a: 1 }, { a: 1, b: 2 }), true)
})

test('classifyStatus', () => {
  assert.equal(classifyStatus(200), 'ok')
  assert.equal(classifyStatus(400), 'validation')
  assert.equal(classifyStatus(409), 'conflict')
  assert.equal(classifyStatus(0), 'network')
  assert.equal(classifyStatus(500), 'server')
})
