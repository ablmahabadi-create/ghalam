export interface ProtectedTextRange {
  start: number
  end: number
}

/**
 * Treat web addresses and email addresses as opaque text. This deliberately
 * includes trailing punctuation when ambiguous: preserving a URL is safer
 * than rewriting it. Explicit editor code ranges are supplied separately.
 */
export function findAddressRanges(text: string): ProtectedTextRange[] {
  const addresses = /https?:\/\/[^\s<>"«»`]+|www\.[^\s<>"«»`]+|[\p{L}\p{N}\u200c._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu
  return Array.from(text.matchAll(addresses), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }))
}
