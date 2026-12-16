import type { EditorTextMap } from '@/lib/books/text-map'
import type { DocumentSuggestion } from '@/types/document'
import { compactPersianWord as compact, type PersianLexicon } from './persian-lexicon'

export const COMPOUND_WORD_RULE = 'persian-compound-word'

const tokenPattern = /(?=\p{Script=Arabic})\p{L}/u
const wordPattern = /[\p{L}\p{M}\p{N}\u200c]+/gu
const gapPattern = /^[\p{Zs}\t]+$/u
const pluralPattern = /^(هایشان|هایمان|هایتان|هایش|هایم|هایت|هایی|های|ها)$/u
const joinedPluralPattern = /^(.*?)(هایشان|هایمان|هایتان|هایش|هایم|هایت|هایی|های|ها)$/u
const nonJoiningEnd = /[اآأإدذرزژوؤ]\p{M}*$/u

/** Only propose plural spacing for bases supported by the lexicon. */
export function isKnownPluralBase(word: string, lexicon?: PersianLexicon): boolean {
  if (!lexicon) return false
  const normalized = compact(word)
  if (lexicon.nominal.has(word) || lexicon.nominal.has(normalized)) return true
  const compound = lexicon.compounds.get(normalized)
  return compound !== undefined && compact(compound.form) === normalized
}

export function preservesLexicalHalfSpace(text: string, suggestion: DocumentSuggestion, lexicon?: PersianLexicon): boolean {
  if (suggestion.originalText !== '\u200c' || suggestion.suggestedText !== '') return false
  const before = text.slice(0, suggestion.startOffset).match(/[\p{L}\p{M}\u200c]+$/u)?.[0]
  const after = text.slice(suggestion.endOffset).match(/^[\p{L}\p{M}\u200c]+/u)?.[0]
  if (!before || !after) return false
  if (/^[\p{Script=Arabic}\p{M}\u200c]+$/u.test(before) && pluralPattern.test(compact(after))) return true
  const word = before + '\u200c' + after
  return lexicon?.compounds.get(compact(word))?.form === word
}

export function findCompoundSuggestions(
  { text, protectedRanges }: Pick<EditorTextMap, 'text' | 'protectedRanges'>,
  lexicon?: PersianLexicon,
): DocumentSuggestion[] {
  if (!lexicon) return []
  const suggestions: DocumentSuggestion[] = []
  const tokens = Array.from(text.matchAll(wordPattern))
  const excluded = [...protectedRanges]
  for (const match of text.matchAll(/(?:\b(?:https?:\/\/|www\.)|[\w.+-]+@|\x60)[^\s\x60]+/giu)) {
    excluded.push({ start: match.index, end: match.index + match[0].length })
  }

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!
    if (!tokenPattern.test(token[0])) continue
    const startOffset = token.index
    let endIndex = index
    let endOffset = startOffset + token[0].length
    let suggestedText = token[0]
    let explanation = 'اجزای این واژه با نیم‌فاصله نوشته می‌شوند.'
    let key = ''
    const partEnds: number[] = []

    for (let cursor = index; cursor < Math.min(index + 3, tokens.length); cursor++) {
      const part = tokens[cursor]!
      if (cursor > index && !gapPattern.test(text.slice(tokens[cursor - 1]!.index + tokens[cursor - 1]![0].length, part.index))) break
      key += compact(part[0])
      const plural = key.match(joinedPluralPattern)
      const sourceParts = partEnds.slice()
      partEnds.push(key.length)
      const entry = lexicon.compounds.get(key)
      const baseEntry = plural ? lexicon.compounds.get(plural[1]!) : undefined
      const competingCount = lexicon.words.get(key)
      const explicitSegments = sourceParts.length > 0 && sourceParts
        .concat(key.length)
        .every((end, index, ends) => lexicon.words.has(key.slice(ends[index - 1] ?? 0, end)))
      const replacement = entry && (
        (competingCount === undefined && (entry.count >= 100 || lexicon.nominal.has(entry.form) || explicitSegments)) ||
        (competingCount !== undefined && entry.count >= 100 && entry.count > competingCount)
      )
        ? entry.form
        : baseEntry && (baseEntry.count >= 100 || lexicon.nominal.has(baseEntry.form)) && competingCount === undefined
          ? baseEntry.form + '\u200c' + plural![2]
          : undefined
      if (!replacement) continue
      const boundaries = new Set<number>()
      let length = 0
      for (const piece of replacement.split('\u200c')) {
        length += compact(piece).length
        boundaries.add(length)
      }
      if (sourceParts.some((boundary) => !boundaries.has(boundary))) continue
      suggestedText = replacement
      endIndex = cursor
      endOffset = part.index + part[0].length
    }

    if (endIndex === index && suggestedText === token[0]) {
      const normalized = compact(token[0])
      const verb = normalized.match(/^(ن?می)(.+)$/u)
      const next = tokens[index + 1]
      if (verb && !token[0].includes('\u200c') && lexicon.verbForms.has(verb[2]!)) {
        suggestedText = verb[1] + '\u200c' + verb[2]
        explanation = 'پیشوند «می» یا «نمی» با نیم‌فاصله به فعل می‌پیوندد.'
      } else if ((normalized === 'می' || normalized === 'نمی') && next &&
        gapPattern.test(text.slice(endOffset, next.index)) && lexicon.verbForms.has(compact(next[0]))) {
        suggestedText = normalized + '\u200c' + next[0]
        endIndex++
        endOffset = next.index + next[0].length
        explanation = 'پیشوند «می» یا «نمی» با نیم‌فاصله به فعل می‌پیوندد.'
      } else if (!token[0].includes('\u200c')) {
        const plural = normalized.match(joinedPluralPattern)
        if (plural && !nonJoiningEnd.test(plural[1]!) && lexicon.nominal.has(plural[1]!) && !lexicon.words.has(normalized)) {
          suggestedText = plural[1] + '\u200c' + plural[2]
          explanation = 'پسوند جمع «ها» با نیم‌فاصله به واژه می‌پیوندد.'
        }
      }
    }

    const suffix = tokens[endIndex + 1]
    if (suffix && pluralPattern.test(compact(suffix[0])) && gapPattern.test(text.slice(endOffset, suffix.index)) &&
      /^[\p{Script=Arabic}\p{M}\u200c]+$/u.test(suggestedText) && isKnownPluralBase(suggestedText, lexicon)) {
      suggestedText += '\u200c' + suffix[0]
      endIndex++
      endOffset = suffix.index + suffix[0].length
    }

    const originalText = text.slice(startOffset, endOffset)
    const spelling = lexicon.hamzaSpellings.get(suggestedText)
    const title = spelling && originalText === suggestedText ? 'اصلاح املا' : 'اصلاح نیم‌فاصله'
    if (spelling) {
      explanation = originalText === suggestedText
        ? 'این واژه با همزه روی الف نوشته می‌شود.'
        : 'همزه و نیم‌فاصلهٔ این واژه اصلاح می‌شوند.'
      suggestedText = spelling
    }
    if (originalText === suggestedText || excluded.some(({ start, end }) => start < endOffset && end > startOffset)) continue
    index = endIndex
    suggestions.push({
      id: `${COMPOUND_WORD_RULE}-${startOffset}`,
      ruleId: COMPOUND_WORD_RULE,
      category: 'Correctness',
      categoryKey: 'correctness',
      status: 'Pending',
      severity: 'Medium',
      title,
      startOffset,
      endOffset,
      originalText,
      suggestedText,
      explanation,
    })
  }
  return suggestions
}
