import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

/**
 * نقشهٔ متن سند: متن ساده و موقعیت هر نویسه در درخت ProseMirror.
 * مرز بلوک‌ها با یک نویسهٔ خط جدید نمایش داده می‌شود تا با استخراج متن سمت سرور هم‌خوان بماند.
 */
export interface EditorTextMap {
  text: string
  positions: number[]
  protectedRanges: { start: number; end: number }[]
}

/** ساخت نقشهٔ متن از سند ویرایشگر. */
export function buildTextMap(doc: ProseMirrorNode): EditorTextMap {
  const positions: number[] = []
  const protectedRanges: { start: number; end: number }[] = []
  let text = ''

  const push = (value: string, position: number): void => {
    text += value
    positions.push(position)
  }

  const walk = (node: ProseMirrorNode, position: number, inCodeBlock = false): void => {
    const protectedCode = inCodeBlock || node.type.spec.code === true
    if (node.isText) {
      const value = node.text ?? ''
      const start = text.length
      for (let index = 0; index < value.length; index += 1) {
        push(value[index] ?? '', position + index)
      }
      if (protectedCode || node.marks.some((mark) => mark.type.name === 'code')) {
        protectedRanges.push({ start, end: text.length })
      }
      return
    }

    if (node.type.name === 'hardBreak') {
      push('\n', position)
      return
    }

    if (node.type.name === 'image') {
      return
    }

    node.forEach((child, offset) => {
      walk(child, position + 1 + offset, protectedCode)
    })

    if (node.isTextblock) {
      push('\n', position + node.nodeSize - 1)
    }
  }

  doc.forEach((child, offset) => {
    walk(child, offset)
  })

  return { text, positions, protectedRanges }
}

/** تبدیل بازهٔ متنی به بازهٔ موقعیت ویرایشگر. */
function toRange(map: EditorTextMap, start: number, end: number): { from: number; to: number } | null {
  if (start < 0 || end <= start || end > map.positions.length) return null

  const from = map.positions[start]
  const last = map.positions[end - 1]
  if (from === undefined || last === undefined) return null

  return { from, to: last + 1 }
}

/** متن زمان تولید پیشنهاد باید با متن فعلی یکسان باشد، حتی برای درج بدون متن اصلی. */
export function isSuggestionSnapshotCurrent(snapshot: string | undefined, current: EditorTextMap): boolean {
  return snapshot !== undefined && snapshot === current.text
}

/** یافتن بازهٔ پیشنهاد فقط در آفست اصلی؛ جابه‌جایی به متن تکراری امن نیست. */
export function resolveSuggestionRange(
  map: EditorTextMap,
  suggestion: { startOffset: number; endOffset?: number; originalText: string },
): { from: number; to: number } | null {
  const { originalText } = suggestion
  const hint = suggestion.startOffset
  if (!originalText) {
    if (suggestion.endOffset !== hint || hint < 0 || hint > map.positions.length) return null
    const anchor = map.positions[hint] ?? (map.positions.at(-1) ?? 0) + 1
    return { from: anchor, to: anchor }
  }

  if (hint < 0 || (suggestion.endOffset !== undefined && suggestion.endOffset !== hint + originalText.length)) return null
  if (map.text.slice(hint, hint + originalText.length) !== originalText) return null
  return toRange(map, hint, hint + originalText.length)
}

/** شمارش واژه‌های متن با در نظر گرفتن نیم‌فاصله. */
export function countWords(text: string): number {
  const matches = text.match(/[\p{L}\p{N}]+(?:[\u200C'’][\p{L}\p{N}]+)*/gu)
  return matches ? matches.length : 0
}

/**
 * موقعیت ویرایشگر برای یک آفست متن ساده. آفست در محدودهٔ متن نگه داشته می‌شود
 * تا نقطهٔ ذخیره‌شده پس از ویرایش‌های کوچک نیز امن و قابل استفاده بماند.
 */
export function editorPositionForPlainOffset(map: EditorTextMap, offset: number): number | null {
  if (map.positions.length === 0) return null
  const index = Math.max(0, Math.min(map.positions.length - 1, Math.trunc(offset)))
  return map.positions[index] ?? null
}

/** آفست متن ساده برای موقعیت مکان‌نما؛ مبنای ذخیرهٔ «ادامه از همان‌جا». */
export function plainOffsetForEditorPosition(map: EditorTextMap, position: number): number {
  let low = 0
  let high = map.positions.length - 1
  let found = 0
  while (low <= high) {
    const middle = (low + high) >> 1
    if ((map.positions[middle] ?? 0) <= position) {
      found = middle
      low = middle + 1
    } else {
      high = middle - 1
    }
  }
  return found
}
