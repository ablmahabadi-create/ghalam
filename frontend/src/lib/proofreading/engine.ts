import type { EditorTextMap } from '@/lib/books/text-map'
import type { DocumentSuggestion } from '@/types/document'
import type { PersianLexicon } from './persian-lexicon'
import type { BookStyleGuide } from './book-style-guide'
import { proofreadBookText } from './book-proofreading'

export const PROOFREADING_ENGINE_VERSION = '1.0.0'

export interface ProofreadingInput {
  text: string
  protectedRanges?: EditorTextMap['protectedRanges']
  lexicon?: PersianLexicon
  style?: Pick<BookStyleGuide, 'virastarEnabled' | 'compoundsEnabled' | 'protectedTerms'>
}

/**
 * Single entry point for the proofreading engine. All callers (editor UI, Web
 * Worker, CLI/worker process) must go through this function so that the set of
 * passes, their order and their filtering stay identical everywhere.
 */
export function analyzeProofreading(input: ProofreadingInput): DocumentSuggestion[] {
  const textMap: Pick<EditorTextMap, 'text' | 'protectedRanges'> = {
    text: input.text,
    protectedRanges: input.protectedRanges ?? [],
  }
  return proofreadBookText(textMap, input.lexicon, input.style)
}

export { proofreadBookText, suggestionsOverlap } from './book-proofreading'