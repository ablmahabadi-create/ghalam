export interface BookStyleGuide {
  virastarEnabled: boolean
  compoundsEnabled: boolean
  protectedTerms: string[]
  revision: string
}

const wordCharacter = /[\p{L}\p{M}\p{N}\u200c]/u

/** Exact, case-sensitive whole-term matches. Offsets are UTF-16 editor offsets. */
export function protectedTermRanges(text: string, terms: readonly string[]): { start: number; end: number }[] {
  const ranges: { start: number; end: number }[] = []
  for (const term of terms) {
    if (!term) continue
    let from = 0
    while (from < text.length) {
      const start = text.indexOf(term, from)
      if (start < 0) break
      const end = start + term.length
      const previous = Array.from(text.slice(Math.max(0, start - 2), start)).at(-1) ?? ''
      const next = Array.from(text.slice(end, end + 2))[0] ?? ''
      if ((!previous || !wordCharacter.test(previous)) && (!next || !wordCharacter.test(next))) ranges.push({ start, end })
      from = start + 1
    }
  }
  return ranges
}

/** سقف شیوه‌نامه؛ هم‌راستا با اعتبارسنجی سرور. */
export const MAX_PROTECTED_TERMS = 100
export const MAX_PROTECTED_TERM_LENGTH = 60

const termWordCharacter = /[\p{L}\p{M}\p{N}\u200c]/u

/**
 * عبارتی که با «استثنا» محافظت می‌شود. اولویت با متن اصلی خود پیشنهاد است
 * (مثل «می شود») و اگر پیشنهاد درج بدون متن باشد، واژهٔ پیرامون مکان‌نما.
 *
 * تنها عبارتی پیشنهاد می‌شود که محافظت از آن واقعاً همین پیشنهاد را حذف کند؛
 * وگرنه دکمهٔ استثنا نمایش داده نمی‌شود و کاربر وعدهٔ توخالی نمی‌گیرد. برای
 * نمونه، استثنای «،» به‌تنهایی هیچ پیشنهاد نقطه‌گذاری‌ای را حذف نمی‌کند.
 */
export function protectedTermForSuggestion(
  text: string,
  suggestion: { startOffset: number; endOffset: number; originalText: string },
): string | null {
  const direct = suggestion.originalText.trim()
  const usable = (value: string): boolean =>
    value.length > 0 && value.length <= MAX_PROTECTED_TERM_LENGTH &&
    !value.includes('\n') && !value.includes('\r') && termWordCharacter.test(value)

  const anchor = Math.max(0, Math.min(text.length, suggestion.startOffset))
  const isWord = (char: string | undefined): boolean => Boolean(char && termWordCharacter.test(char))
  let from = anchor
  let to = anchor
  while (from > 0 && isWord(text[from - 1])) from -= 1
  while (to < text.length && isWord(text[to])) to += 1
  const word = text.slice(from, to).trim()

  for (const candidate of [direct, word]) {
    if (!usable(candidate)) continue
    // همان قاعدهٔ هم‌پوشانی که در خط تولید پیشنهاد به کار می‌رود؛ درجِ دقیقاً روی
    // مرز عبارت محافظت‌شده در آن‌جا حذف نمی‌شود، پس این‌جا هم وعده داده نمی‌شود.
    const covered = protectedTermRanges(text, [candidate]).some((range) =>
      suggestion.startOffset < range.end && suggestion.endOffset > range.start ||
      suggestion.startOffset === suggestion.endOffset && suggestion.startOffset > range.start && suggestion.startOffset < range.end)
    if (covered) return candidate
  }
  return null
}

/** افزودن استثنا با رعایت سقف و بی‌تکراربودن؛ اگر افزودنی نباشد null. */
export function withProtectedTerm(guide: BookStyleGuide, term: string): BookStyleGuide | null {
  const value = term.trim()
  if (!value || value.length > MAX_PROTECTED_TERM_LENGTH) return null
  if (guide.protectedTerms.includes(value)) return null
  if (guide.protectedTerms.length >= MAX_PROTECTED_TERMS) return null
  return { ...guide, protectedTerms: [...guide.protectedTerms, value] }
}

/** حذف استثنا برای واگردانی یا مدیریت فهرست. */
export function withoutProtectedTerm(guide: BookStyleGuide, term: string): BookStyleGuide {
  return { ...guide, protectedTerms: guide.protectedTerms.filter((item) => item !== term) }
}
