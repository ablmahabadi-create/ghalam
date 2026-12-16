import type { EditorTextMap } from '@/lib/books/text-map'
import type { DocumentSuggestion } from '@/types/document'
import { findCompoundSuggestions, isKnownPluralBase, preservesLexicalHalfSpace } from './compound-words'
import type { PersianLexicon } from './persian-lexicon'
import { proofreadWithVirastar } from './virastar'
import { findAddressRanges } from './protected-text'
import { protectedTermRanges, type BookStyleGuide } from './book-style-guide'

/** Half-open ranges; an insertion at the start of another edit also conflicts. */
export function suggestionsOverlap(first: DocumentSuggestion, second: DocumentSuggestion): boolean {
  if (first.startOffset === second.startOffset) return true
  return first.startOffset < second.endOffset && second.startOffset < first.endOffset
}

// Suppress library spacing edits at ambiguous «base ها» boundaries. The
// dictionary must support the base; unknown names may therefore be missed.
function ambiguousPluralGaps(text: string, lexicon?: PersianLexicon): { start: number; end: number }[] {
  const gaps: { start: number; end: number }[] = []
  const pattern = /(?<![\p{L}\p{M}\u200c])([\p{Script=Arabic}\p{M}\u200c]+)([ \t]+)(هایشان|هایمان|هایتان|هایش|هایم|هایت|هایی|های|ها)(?![\p{L}\p{M}\u200c])/gu
  for (const match of text.matchAll(pattern)) {
    const base = match[1]!
    const gap = match[2]!
    if (!isKnownPluralBase(base, lexicon)) {
      const start = match.index + base.length
      gaps.push({ start, end: start + gap.length })
    }
  }
  return gaps
}

function touchesAmbiguousGap(item: DocumentSuggestion, gaps: { start: number; end: number }[]): boolean {
  if (!/^[\s\u200c]*$/u.test(item.originalText + item.suggestedText)) return false
  return gaps.some(({ start, end }) => item.startOffset < end && item.endOffset > start ||
    item.startOffset === item.endOffset && item.startOffset >= start && item.startOffset <= end)
}

/** Local book/editor pipeline. Offsets refer to the input text in UTF-16 code units. */
export function proofreadBookText(
  { text, protectedRanges }: Pick<EditorTextMap, 'text' | 'protectedRanges'>,
  lexicon?: PersianLexicon,
  style?: Pick<BookStyleGuide, 'virastarEnabled' | 'compoundsEnabled' | 'protectedTerms'>,
): DocumentSuggestion[] {
  // A trailing editor block separator is not part of the proofread text. Other
  // positions are unchanged, so returned offsets still refer to the input.
  const source = text.replace(/\n$/, '')
  const protectedText = [...protectedRanges, ...findAddressRanges(source), ...protectedTermRanges(source, style?.protectedTerms ?? [])]
  const compounds = style?.compoundsEnabled === false ? [] : findCompoundSuggestions({ text: source, protectedRanges: protectedText }, lexicon)
  const gaps = ambiguousPluralGaps(source, lexicon)
  const virastar = style?.virastarEnabled === false ? [] : proofreadWithVirastar(source, protectedText, true)
  return [
    ...compounds,
    ...virastar.filter((item) =>
      !preservesLexicalHalfSpace(source, item, lexicon) &&
      !touchesAmbiguousGap(item, gaps) &&
      !compounds.some((compound) => suggestionsOverlap(compound, item))),
  ].filter((item) => !protectedText.some((range) =>
    item.startOffset < range.end && item.endOffset > range.start ||
    item.startOffset === item.endOffset && item.startOffset > range.start && item.startOffset < range.end))
}
