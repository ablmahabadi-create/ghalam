import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { evaluateReference, type ReferenceCorpus } from './evaluate-reference'
import { parsePersianLexicon } from './persian-lexicon'

if (process.argv.length !== 3) {
  console.error('Usage: pnpm exec tsx src/lib/proofreading/evaluate-reference-cli.ts /path/to/reviewed-corpus.json')
  process.exit(2)
}
try {
  const corpus = JSON.parse(readFileSync(process.argv[2]!, 'utf8')) as ReferenceCorpus
  const lexiconPath = fileURLToPath(new URL('../../../public/persian-lexicon-hazm.txt', import.meta.url))
  const lexicon = parsePersianLexicon(readFileSync(lexiconPath, 'utf8'))
  const cases = evaluateReference(corpus, lexicon)
  const totals = cases.reduce((a, c) => ({
    matched: a.matched + c.matched, suggested: a.suggested + c.suggested, expected: a.expected + c.expected,
    unmatchedSuggestions: a.unmatchedSuggestions + c.unmatchedSuggestions.length,
    unmatchedReference: a.unmatchedReference + c.unmatchedReference.length,
  }), { matched: 0, suggested: 0, expected: 0, unmatchedSuggestions: 0, unmatchedReference: 0 })
  console.log(JSON.stringify({ note: 'Exact matches only; all unmatched items require human adjudication.', totals, cases }, null, 2))
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Invalid input')
  process.exitCode = 1
}
