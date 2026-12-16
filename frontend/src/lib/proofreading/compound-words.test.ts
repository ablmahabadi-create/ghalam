import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { findCompoundSuggestions } from './compound-words'
import { parsePersianLexicon } from './persian-lexicon'

// Expected results are authored independently of the implementation; these samples
// are a small engineering regression set, not a professionally reviewed corpus.
const lexiconPath = fileURLToPath(new URL('../../../public/persian-lexicon-hazm.txt', import.meta.url))
const lexicon = parsePersianLexicon(readFileSync(lexiconPath, 'utf8'))
const cases = [
  { text: 'او می رود.', expected: [['می رود', 'می‌رود']] },
  { text: 'او ميرود.', expected: [['ميرود', 'می‌رود']] },
  { text: 'این کتاب ها هستند.', expected: [['کتاب ها', 'کتاب‌ها']] },
  { text: 'او می‌رود و کتاب‌ها را می‌خواند.', expected: [] },
  { text: 'می تهران را دوست دارم.', expected: [] },
  { text: 'این نام کتاب است.', expected: [] },
] as const

test('lexicon-based suggestions match independently specified examples', () => {
  for (const { text, expected } of cases) {
    const suggestions = findCompoundSuggestions({ text, protectedRanges: [] }, lexicon)
    assert.deepEqual(suggestions.map(({ originalText, suggestedText }) => [originalText, suggestedText]), expected, text)
    for (const suggestion of suggestions) {
      assert.equal(text.slice(suggestion.startOffset, suggestion.endOffset), suggestion.originalText, text)
    }
  }
})

test('lexicon-based suggestions do not modify protected spans or URL content', () => {
  const text = 'کتاب ها و می رود در https://example.com/کتاب'
  const start = text.indexOf('کتاب ها')
  const suggestions = findCompoundSuggestions({ text, protectedRanges: [{ start, end: start + 'کتاب ها'.length }] }, lexicon)
  assert.deepEqual(suggestions.map(({ originalText, suggestedText }) => [originalText, suggestedText]), [['می رود', 'می‌رود']])
})
