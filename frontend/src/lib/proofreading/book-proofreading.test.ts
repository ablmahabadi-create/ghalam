import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { proofreadBookText, suggestionsOverlap } from './book-proofreading'
import { parsePersianLexicon } from './persian-lexicon'
import { findAddressRanges } from './protected-text'
import { protectedTermRanges } from './book-style-guide'

const lexicon = parsePersianLexicon(readFileSync(fileURLToPath(new URL('../../../public/persian-lexicon-hazm.txt', import.meta.url)), 'utf8'))

test('book pipeline combines independent engines without conflicting edits', () => {
  const text = 'اين کتاب ها را می خوانم.\n'
  const suggestions = proofreadBookText({ text, protectedRanges: [] }, lexicon)
  assert.deepEqual(suggestions.map((item) => [item.originalText, item.suggestedText, item.ruleId]), [
    ['کتاب ها', 'کتاب‌ها', 'persian-compound-word'],
    ['می خوانم', 'می‌خوانم', 'persian-compound-word'],
    ['ي', 'ی', 'nekofar-virastar'],
  ])
  for (const [index, item] of suggestions.entries()) {
    assert.equal(text.slice(item.startOffset, item.endOffset), item.originalText)
    assert.ok(suggestions.slice(index + 1).every((other) => !suggestionsOverlap(item, other)))
  }
})

test('book pipeline preserves correct half-spaces and protected spans', () => {
  const correct = 'او می‌رود و کتاب‌ها را می‌خواند.\n'
  assert.deepEqual(proofreadBookText({ text: correct, protectedRanges: [] }, lexicon), [])
  const text = 'کتاب ها و می رود.\n'
  const suggestions = proofreadBookText({ text, protectedRanges: [{ start: 0, end: 7 }] }, lexicon)
  assert.ok(suggestions.some((item) => item.originalText === 'می رود'))
  assert.ok(suggestions.every((item) => item.startOffset >= 7))
})

test('book suggestions leave Persian URLs and email addresses unchanged', () => {
  const text = 'اين لینک https://example.com/اين?كتاب=1 و ایمیل نام.كتاب@example.com درست است.\n'
  const addresses = findAddressRanges(text)
  assert.equal(addresses.length, 2)
  const suggestions = proofreadBookText({ text, protectedRanges: [] }, lexicon)
  assert.ok(suggestions.some((item) => item.originalText === 'ي' && item.startOffset === 1))
  for (const item of suggestions) {
    assert.ok(addresses.every(({ start, end }) => item.startOffset === item.endOffset
      ? item.startOffset < start || item.startOffset > end
      : item.endOffset <= start || item.startOffset >= end))
  }
  const result = suggestions.slice().sort((a, b) => b.startOffset - a.startOffset)
    .reduce((value, item) => value.slice(0, item.startOffset) + item.suggestedText + value.slice(item.endOffset), text)
  assert.ok(result.includes('https://example.com/اين?كتاب=1'))
  assert.ok(result.includes('نام.كتاب@example.com'))
})

test('ambiguous plural suffixes are not rewritten without a known nominal base', () => {
  for (const text of ['با ها بحث کرد.', 'اما ها در متن آمده است.', 'رازآفرین ها آمدند.']) {
    const suggestions = proofreadBookText({ text, protectedRanges: [] }, lexicon)
    const suffix = text.indexOf(' ها')
    assert.ok(suggestions.every((item) => item.endOffset <= suffix || item.startOffset > suffix + 1), text)
  }
  for (const [text, expected] of [
    ['کتاب ها هستند.', 'کتاب‌ها'],
    ['آن ها آمدند.', 'آن‌ها'],
    ['نویسنده ها آمدند.', 'نویسنده‌ها'],
  ]) {
    assert.ok(proofreadBookText({ text: text!, protectedRanges: [] }, lexicon)
      .some((item) => item.suggestedText === expected), text)
  }
})

test('book pipeline still provides non-lexical suggestions when lexicon is missing', () => {
  const text = 'اين کتاب ها\n'
  const suggestions = proofreadBookText({ text, protectedRanges: [] })
  assert.ok(suggestions.some((item) => item.originalText === 'ي' && item.suggestedText === 'ی'))
  assert.ok(suggestions.every((item) => item.ruleId !== 'persian-compound-word'))
})

test('book style guide independently disables engines and protects exact terms', () => {
  const text = 'اين کتاب ها و اينجا می رود.\n'
  const input = { text, protectedRanges: [] }
  const both = { virastarEnabled: true, compoundsEnabled: true, protectedTerms: ['اين', 'کتاب ها'] }
  const suggestions = proofreadBookText(input, lexicon, both)
  const ranges = protectedTermRanges(text, both.protectedTerms)
  assert.deepEqual(ranges, [{ start: 0, end: 3 }, { start: 4, end: 11 }])
  assert.ok(suggestions.some((item) => item.originalText === 'می رود'))
  assert.ok(suggestions.every((item) => ranges.every((range) => item.endOffset <= range.start || item.startOffset >= range.end)))
  assert.ok(proofreadBookText(input, lexicon, { ...both, virastarEnabled: false }).every((item) => item.ruleId !== 'nekofar-virastar'))
  assert.ok(proofreadBookText(input, lexicon, { ...both, compoundsEnabled: false }).every((item) => item.ruleId !== 'persian-compound-word'))
  assert.deepEqual(proofreadBookText(input, lexicon, { ...both, virastarEnabled: false, compoundsEnabled: false }), [])
})

test('protected terms match exact standalone spelling including half spaces and emoji offsets', () => {
  const text = '😀 نام ويژه، نام ويژه‌ها و نام ويژه.'
  const ranges = protectedTermRanges(text, ['نام ويژه'])
  assert.equal(ranges.length, 2)
  assert.equal(text.slice(ranges[0]!.start, ranges[0]!.end), 'نام ويژه')
  assert.equal(text.slice(ranges[1]!.start, ranges[1]!.end), 'نام ويژه')
})
