/** شکستن HTML ویرایشگر به بلوک‌های قابل صفحه‌بندی. */
import DOMPurify from 'dompurify'

export type PrintBlockKind = 'heading' | 'section' | 'paragraph' | 'list' | 'quote' | 'code' | 'media' | 'other'

export interface PrintBlock {
  id: string
  html: string
  kind: PrintBlockKind
}

function kindOf(tag: string): PrintBlockKind {
  if (tag === 'h1' || tag === 'h2') return tag === 'h1' ? 'heading' : 'section'
  if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') return 'section'
  if (tag === 'p') return 'paragraph'
  if (tag === 'ul' || tag === 'ol') return 'list'
  if (tag === 'blockquote') return 'quote'
  if (tag === 'pre') return 'code'
  if (tag === 'img' || tag === 'figure' || tag === 'table') return 'media'
  return 'other'
}

/** استخراج بلوک‌های سطح بالای HTML سند؛ در محیط سرور آرایهٔ خالی برمی‌گرداند. */
export function extractBlocks(html: string): PrintBlock[] {
  if (!html || typeof DOMParser === 'undefined') return []

  // Both measurement and visible preview insert these blocks as HTML. Treat
  // persisted book content as untrusted before either insertion point.
  const safe = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'del', 'sub', 'sup', 'mark', 'span', 'div', 'br', 'hr', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'figure', 'figcaption', 'img', 'a'],
    ALLOWED_ATTR: ['class', 'dir', 'lang', 'colspan', 'rowspan', 'start', 'alt', 'title', 'src', 'href'],
    ALLOW_DATA_ATTR: false,
  })
  const parsed = new DOMParser().parseFromString(safe, 'text/html')
  const blocks: PrintBlock[] = []
  let index = 0

  Array.from(parsed.body.children).forEach((element) => {
    const tag = element.tagName.toLowerCase()
    const outer = element.outerHTML
    if (!outer.trim()) return
    if (tag === 'p' && !element.textContent?.trim() && element.children.length === 0) {
      // پاراگراف‌های خالی حذف می‌شوند تا صفحه‌بندی سوراخ نشود.
      return
    }

    blocks.push({ id: `blk-${index}`, html: outer, kind: kindOf(tag) })
    index += 1
  })

  return blocks
}

/** توزیع بلوک‌ها در صفحه‌ها بر پایهٔ ارتفاع اندازه‌گیری‌شدهٔ هر بلوک. */
export function distributePages(
  heights: number[],
  contentHeight: number,
  gap: number,
  isHeading?: (index: number) => boolean,
): number[][] {
  const pages: number[][] = []
  let current: number[] = []
  let used = 0

  heights.forEach((height, index) => {
    const addition = current.length === 0 ? height : height + gap
    // تیتر تنها در انتهای صفحه نمی‌ماند؛ کمی جا برای بلوک بعدی رزرو می‌شود.
    const reserve =
      isHeading?.(index) && index + 1 < heights.length
        ? Math.min(heights[index + 1] ?? 0, contentHeight * 0.12)
        : 0

    if (current.length > 0 && used + addition + reserve > contentHeight) {
      pages.push(current)
      current = [index]
      used = height
      return
    }

    current.push(index)
    used += addition
  })

  if (current.length > 0) pages.push(current)
  return pages.length > 0 ? pages : [[]]
}

/** شمار واژه‌های تقریبی محتوای سند. */
export function estimateWords(blocks: PrintBlock[]): number {
  const text = blocks
    .map((block) => block.html.replace(/<[^>]+>/g, ' '))
    .join(' ')
    .trim()
  if (!text) return 0
  return text.split(/\s+/).filter(Boolean).length
}
