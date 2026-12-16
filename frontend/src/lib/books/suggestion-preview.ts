import { resolveSuggestionRange, type EditorTextMap } from '@/lib/books/text-map'
import type { DocumentSuggestion } from '@/types/document'

export function suggestionPreview(map: EditorTextMap | null, suggestion: DocumentSuggestion) {
  const fallback = { before: '', after: '' }
  if (!map) return fallback

  const range = resolveSuggestionRange(map, suggestion)
  if (!range) return fallback

  const hint = suggestion.startOffset
  const start = map.positions[hint] === range.from
    ? hint
    : map.positions.indexOf(range.from)
  if (start < 0) return fallback

  const end = start + suggestion.originalText.length
  const touchesWord = /[\p{L}\p{M}\p{N}\u200c]/u.test(suggestion.originalText + suggestion.suggestedText)
  const spacingChange = /^[\p{Zs}\t\u200c]+$/u.test(suggestion.originalText + suggestion.suggestedText)
  if (!touchesWord && !spacingChange) return fallback

  const before = map.text.slice(0, start).match(/[\p{L}\p{M}\p{N}\u200c]+$/u)?.[0] ?? ''
  const after = map.text.slice(end).match(/^[\p{L}\p{M}\p{N}\u200c]+/u)?.[0] ?? ''
  if (spacingChange && (!before || !after)) return fallback

  return {
    before,
    after,
  }
}

export function changeLabel(value: string): string | null {
  if (!value) return null
  if (/^[\s\u200c]+$/u.test(value)) {
    if (/^[ ]+$/u.test(value)) return value.length === 1 ? 'یک فاصله' : 'چند فاصله'
    if (/^\u200c+$/u.test(value)) return 'نیم‌فاصله'
    if (/^[\r\n]+$/u.test(value)) return 'شکست خط'
    return 'فاصله یا شکست خط'
  }
  return null
}
