import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { analyzeProofreading } from './engine'
import { parsePersianLexicon } from './persian-lexicon'

const lexicon = parsePersianLexicon(readFileSync(fileURLToPath(new URL('../../../public/persian-lexicon-hazm.txt', import.meta.url)), 'utf8'))

test('engine single entry point matches book pipeline', () => {
  const text = 'اين کتاب ها را می خوانم.\n'
  const suggestions = analyzeProofreading({ text, protectedRanges: [], lexicon })
  assert.deepEqual(suggestions.map((item) => [item.originalText, item.suggestedText]), [
    ['کتاب ها', 'کتاب‌ها'],
    ['می خوانم', 'می‌خوانم'],
    ['ي', 'ی'],
  ])
})

test('engine honors style toggles', () => {
  const text = 'کتاب ها را می خوانم.\n'
  const off = analyzeProofreading({ text, protectedRanges: [], lexicon, style: { virastarEnabled: false, compoundsEnabled: false, protectedTerms: [] } })
  assert.equal(off.length, 0)
})

test('engine exports a version', async () => {
  const { PROOFREADING_ENGINE_VERSION } = await import('./engine')
  assert.equal(typeof PROOFREADING_ENGINE_VERSION, 'string')
})