import assert from 'node:assert/strict'
import test from 'node:test'
import { proofreadBookText } from './book-proofreading'
import {
  MAX_PROTECTED_TERMS,
  protectedTermForSuggestion,
  protectedTermRanges,
  withProtectedTerm,
  withoutProtectedTerm,
  type BookStyleGuide,
} from './book-style-guide'

const guide: BookStyleGuide = {
  virastarEnabled: true,
  compoundsEnabled: true,
  protectedTerms: ['نام خاص'],
  revision: '00000000-0000-0000-0000-000000000001',
}

test('the suggestion text itself becomes the exception term when it suppresses the proposal', () => {
  const text = 'او می شود بیاید'
  assert.equal(protectedTermForSuggestion(text, { startOffset: 3, endOffset: 9, originalText: 'می شود' }), 'می شود')
  assert.equal(protectedTermForSuggestion(text, { startOffset: 3, endOffset: 9, originalText: 'کتاب' }), 'می')
})

test('nothing is offered when a term cannot actually hide the proposal', () => {
  const text = 'او می رود،این متن است!'
  const comma = text.indexOf('،')
  assert.equal(protectedTermForSuggestion(text, { startOffset: comma, endOffset: comma + 1, originalText: '،' }), null)
  assert.equal(protectedTermForSuggestion('...', { startOffset: 1, endOffset: 1, originalText: '' }), null)
})

test('insertion proposals fall back to the surrounding word when it truly hides them', () => {
  const text = 'کتاب را بخوان'
  const start = text.indexOf('بخوان')
  const inside = start + 2
  assert.equal(protectedTermForSuggestion(text, { startOffset: inside, endOffset: inside, originalText: '' }), 'بخوان')
  // درج دقیقاً روی مرز عبارت با قاعدهٔ خط تولید حذف نمی‌شود؛ پس دکمه هم نمایش داده نمی‌شود.
  assert.equal(protectedTermForSuggestion(text, { startOffset: start, endOffset: start, originalText: '' }), null)
  assert.equal(protectedTermForSuggestion(text, { startOffset: 0, endOffset: 0, originalText: 'x'.repeat(61) }), null)
})

test('adding an exception respects the server limits and never rewrites later revisions', () => {
  assert.equal(withProtectedTerm(guide, 'نام خاص'), null)
  assert.equal(withProtectedTerm(guide, '   '), null)
  assert.equal(withProtectedTerm(guide, 'x'.repeat(61)), null)
  const full: BookStyleGuide = { ...guide, protectedTerms: Array.from({ length: MAX_PROTECTED_TERMS }, (_, index) => `واژهٔ ${index}`) }
  assert.equal(withProtectedTerm(full, 'تازه'), null)

  const added = withProtectedTerm(guide, ' می شود ')
  assert.ok(added)
  assert.deepEqual(added.protectedTerms, ['نام خاص', 'می شود'])
  assert.equal(added.revision, guide.revision, 'شناسهٔ بازبینی باید از پاسخ سرور بیاید، نه از حدس محلی.')
})

test('an exception suppresses every exact match in this book and can be undone', () => {
  const text = 'او می شود بیاید و می‌شود ماند'
  const next = withProtectedTerm({ ...guide, protectedTerms: [] }, 'می شود')
  assert.ok(next)
  assert.deepEqual(protectedTermRanges(text, next.protectedTerms), [{ start: 3, end: 9 }])
  assert.deepEqual(protectedTermRanges(text, guide.protectedTerms), [], 'کتاب دیگر نباید از این استثنا اثر بگیرد.')
  assert.deepEqual(withoutProtectedTerm(next, 'می شود').protectedTerms, [])
})

test('the proofreading pipeline drops proposals covered by a book exception', () => {
  const text = 'ي ك می رود'
  const editorMap = { text, positions: Array.from({ length: text.length }, (_, index) => index + 1), protectedRanges: [] }
  const style = { virastarEnabled: true, compoundsEnabled: true, protectedTerms: [] as string[] }
  const before = proofreadBookText(editorMap, undefined, style)
  assert.ok(before.length >= 2)
  const after = proofreadBookText(editorMap, undefined, { ...style, protectedTerms: ['ي'] })
  assert.equal(after.length, before.length - 1)
  assert.ok(!after.some((item) => item.originalText === 'ي'))
})
