import assert from 'node:assert/strict'
import test from 'node:test'
import createVirastar from '@nekofar/virastar'
import { proofreadWithVirastar } from './virastar'

const challenges = [
  'اين كتاب را مي خوانم و نمي خواهم آن را فراموش كنم.',
  'كتاب ها و كتاب هاي قديمي تر و بهترين نمونه ها را ببينيد.',
  'سلام ،دنیا ؛چطور هستی ؟خوبم !',
  'او گفت ( این یک «آزمایش» است ) و رفت.',
  'اینــــ متن کشیده را بررسی کن.',
  'سال 2026 و عدد ۱۲۳ در گزارش هستند.',
  'لطفاً متن را واقعاً بررسی کنید.',
  'نام آذرخش و QalamAPI_v2 نباید تغییر کنند: https://example.com/v1.2.3',
]

test('Virastar converts the challenge corpus to its own normalized output', () => {
  let count = 0
  const virastar = createVirastar()
  for (const sentence of challenges) {
    const suggestions = proofreadWithVirastar(sentence)
    count += suggestions.length
    for (const suggestion of suggestions) {
      assert.equal(sentence.slice(suggestion.startOffset, suggestion.endOffset), suggestion.originalText)
      assert.doesNotMatch(suggestion.title + suggestion.explanation, /virastar/i)
      assert.equal(suggestion.ruleId, 'nekofar-virastar')
      assert.equal(suggestion.category, 'Correctness')
    }
    const reconstructed = suggestions
      .slice()
      .sort((left, right) => right.startOffset - left.startOffset)
      .reduce((text, suggestion) =>
        text.slice(0, suggestion.startOffset) + suggestion.suggestedText + text.slice(suggestion.endOffset), sentence)
    assert.equal(reconstructed, virastar.process(sentence))
  }
  assert.ok(count >= 8)
  assert.ok(virastar.process(challenges[7]!).includes('QalamAPI_v2'))
  assert.ok(virastar.process(challenges[7]!).includes('https://example.com/v1.2.3'))
})

test('suggestion offsets point to exact source text and remain sequential', () => {
  const text = 'ي ك می رود،این متن است!'
  const suggestions = proofreadWithVirastar(text)
  for (const suggestion of suggestions) {
    assert.equal(text.slice(suggestion.startOffset, suggestion.endOffset), suggestion.originalText)
  }
  const accepted = suggestions.find((item) => item.originalText.length !== item.suggestedText.length)
  assert.ok(accepted)
  const updated = text.slice(0, accepted.startOffset) + accepted.suggestedText + text.slice(accepted.endOffset)
  const remaining = proofreadWithVirastar(updated)
  for (const suggestion of remaining) {
    assert.equal(updated.slice(suggestion.startOffset, suggestion.endOffset), suggestion.originalText)
  }
})

test('overlapping protected spans are merged and remain unchanged', () => {
  const text = 'يييييييي و اين'
  const ranges = [{ start: 0, end: 4 }, { start: 2, end: 8 }]
  const suggestions = proofreadWithVirastar(text, ranges)
  assert.ok(suggestions.some((item) => item.startOffset > 8))
  assert.ok(suggestions.every((item) => item.startOffset >= 8))
  const rebuilt = suggestions.slice().sort((a, b) => b.startOffset - a.startOffset)
    .reduce((value, item) => value.slice(0, item.startOffset) + item.suggestedText + value.slice(item.endOffset), text)
  assert.equal(rebuilt.slice(0, 8), text.slice(0, 8))
})

test('protected inline code spans are kept unchanged', () => {
  const text = 'قبل می رود QalamAPI_v2 بعد'
  const start = text.indexOf('QalamAPI_v2')
  const suggestions = proofreadWithVirastar(text, [{ start, end: start + 'QalamAPI_v2'.length }])
  assert.ok(suggestions.length > 0)
  assert.ok(suggestions.every((suggestion) => !suggestion.originalText.includes('QalamAPI_v2')))
  const rebuilt = suggestions.reduce((value, suggestion) =>
    value.slice(0, suggestion.startOffset) + suggestion.suggestedText + value.slice(suggestion.endOffset), text)
  assert.ok(rebuilt.includes('QalamAPI_v2'))
})
