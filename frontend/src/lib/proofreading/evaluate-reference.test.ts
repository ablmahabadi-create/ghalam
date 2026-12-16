import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { evaluateReference, type ReferenceCorpus } from './evaluate-reference'
import { parsePersianLexicon } from './persian-lexicon'

const lexicon = parsePersianLexicon(readFileSync(fileURLToPath(new URL('../../../public/persian-lexicon-hazm.txt', import.meta.url)), 'utf8'))
const style = { virastarEnabled: true, compoundsEnabled: true, protectedTerms: [] }

test('reference scorer distinguishes exact matches, unmatched proposals and missed references', () => {
  const corpus: ReferenceCorpus = { style, cases: [
    { id: 'known', text: 'او می رود.', expected: [{ start: 3, end: 9, replacement: 'می‌رود' }] },
    { id: 'proposal', text: 'او می رود.', expected: [] },
    { id: 'missed', text: 'متن درست', expected: [{ start: 0, end: 3, replacement: 'واژه' }] },
    { id: 'none', text: 'متن درست', expected: [] },
  ] }
  const [known, proposal, missed, none] = evaluateReference(corpus, lexicon)
  assert.equal(known!.matched, 1)
  assert.equal(known!.unmatchedSuggestions.length, 0)
  assert.equal(proposal!.unmatchedSuggestions[0]?.original, 'می رود')
  assert.deepEqual(missed!.unmatchedReference, [{ start: 0, end: 3, original: 'متن', replacement: 'واژه' }])
  assert.equal(none!.suggested, 0)
  assert.equal(none!.expected, 0)
})

test('reference scorer rejects duplicate ids, duplicate edits and out of range offsets', () => {
  const sample: ReferenceCorpus = { style, cases: [{ id: 'a', text: '😀 کتاب', expected: [] }] }
  assert.throws(() => evaluateReference({ ...sample, cases: [sample.cases[0]!, sample.cases[0]!] }, lexicon), /duplicate id/)
  const edit = { start: 3, end: 7, replacement: 'دفتر' }
  assert.throws(() => evaluateReference({ ...sample, cases: [{ ...sample.cases[0]!, expected: [edit, edit] }] }, lexicon), /Duplicate reference/)
  assert.throws(() => evaluateReference({ ...sample, cases: [{ ...sample.cases[0]!, expected: [{ ...edit, end: 99 }] }] }, lexicon), /Invalid reference/)
  assert.equal(evaluateReference({ ...sample, cases: [{ ...sample.cases[0]!, expected: [edit] }] }, lexicon)[0]!.unmatchedReference[0]!.original, 'کتاب')
})
