import { proofreadBookText } from './book-proofreading'
import type { PersianLexicon } from './persian-lexicon'
import type { BookStyleGuide } from './book-style-guide'

/** Exact spans use JavaScript UTF-16 offsets, half-open [start, end). */
export interface ReferenceEdit { start: number; end: number; replacement: string }
export interface ReferenceCase { id: string; text: string; expected: ReferenceEdit[] }
export interface ReferenceCorpus {
  cases: ReferenceCase[]
  style: Pick<BookStyleGuide, 'virastarEnabled' | 'compoundsEnabled' | 'protectedTerms'>
}
export interface UnmatchedEdit extends ReferenceEdit { original: string; ruleId?: string }
export interface CaseAssessment {
  id: string
  matched: number
  suggested: number
  expected: number
  unmatchedSuggestions: UnmatchedEdit[]
  unmatchedReference: UnmatchedEdit[]
}

/** Exact agreement only. Unmatched edits must be adjudicated by a human:
 * different segmentations or multiple valid corrections are not automatic errors. */
export function evaluateReference(corpus: ReferenceCorpus, lexicon: PersianLexicon): CaseAssessment[] {
  if (!corpus || !Array.isArray(corpus.cases) || !corpus.style ||
      typeof corpus.style.virastarEnabled !== 'boolean' || typeof corpus.style.compoundsEnabled !== 'boolean' ||
      !Array.isArray(corpus.style.protectedTerms) || corpus.style.protectedTerms.some(x => typeof x !== 'string'))
    throw new Error('Invalid corpus or explicit style settings')
  const ids = new Set<string>()
  return corpus.cases.map(item => {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id) ||
        typeof item.text !== 'string' || !Array.isArray(item.expected)) throw new Error('Invalid case or duplicate id')
    ids.add(item.id)
    const seen = new Set<string>()
    for (const edit of item.expected) {
      if (!edit || !Number.isInteger(edit.start) || !Number.isInteger(edit.end) ||
          edit.start < 0 || edit.end < edit.start || edit.end > item.text.length || typeof edit.replacement !== 'string')
        throw new Error(`Invalid reference edit in case ${item.id}`)
      const key = JSON.stringify([edit.start, edit.end, edit.replacement])
      if (seen.has(key)) throw new Error(`Duplicate reference edit in case ${item.id}`)
      seen.add(key)
    }
    const suggestions = proofreadBookText({ text: item.text, protectedRanges: [] }, lexicon, corpus.style)
    const unmatchedReference = [...item.expected]
    const unmatchedSuggestions: UnmatchedEdit[] = []
    let matched = 0
    for (const suggestion of suggestions) {
      const index = unmatchedReference.findIndex(edit => edit.start === suggestion.startOffset && edit.end === suggestion.endOffset && edit.replacement === suggestion.suggestedText)
      if (index >= 0) { matched++; unmatchedReference.splice(index, 1) }
      else unmatchedSuggestions.push({ start: suggestion.startOffset, end: suggestion.endOffset, replacement: suggestion.suggestedText, original: suggestion.originalText, ruleId: suggestion.ruleId })
    }
    return {
      id: item.id, matched, suggested: suggestions.length, expected: item.expected.length,
      unmatchedSuggestions,
      unmatchedReference: unmatchedReference.map(edit => ({ ...edit, original: item.text.slice(edit.start, edit.end) })),
    }
  })
}
