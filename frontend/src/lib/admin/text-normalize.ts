// Search-only normalizer (ADM-043).
// Apply to search queries only; never to book body text.

const ARABIC_YEH = /\u064A/g // ي
const PERSIAN_YEH = '\u06CC' // ی
const ARABIC_KEH = /\u0643/g // ك
const PERSIAN_KEH = '\u06A9' // ک

// Persian/Arabic digits -> ASCII
const DIGIT_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
}

export function normalizeSearchQuery(input: string): string {
  if (!input) return ''
  let out = input
  // unify Arabic letters to Persian
  out = out.replace(ARABIC_YEH, PERSIAN_YEH)
  out = out.replace(ARABIC_KEH, PERSIAN_KEH)
  // normalize half-space (ZWNJ) variants: remove zero-width spaces except ZWNJ? Keep ZWNJ as half-space.
  out = out.replace(/\u200C{2,}/g, '\u200C')
  // convert Persian/Arabic digits to ASCII for consistent search
  out = out.replace(/[۰-۹٠-٩]/g, (ch) => DIGIT_MAP[ch] ?? ch)
  // trim and collapse multiple spaces (but keep ZWNJ)
  out = out.replace(/[ \t]{2,}/g, ' ').trim()
  return out
}

export function isSearchNormalized(input: string): boolean {
  return normalizeSearchQuery(input) === input
}
