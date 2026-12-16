import type { BookChunk, ChapterDetail, ChapterRevisionReason, ChapterSummary, ChapterSuggestion } from '@/types/book'
import type { CategoryKey, DocumentDetail, DocumentSuggestion } from '@/types/document'

const CATEGORY_KEYS: Record<string, CategoryKey> = {
  Correctness: 'correctness',
  Clarity: 'clarity',
  Engagement: 'engagement',
  Delivery: 'delivery',
}

/** تبدیل HTML سادهٔ فصل به متن قابل نمایش؛ فقط برای پیش‌نمایش، بدون تفسیر HTML. */
export function stripChapterHtml(html: string): string {
  return html
    .replace(/<\/(p|div|h1|h2|li)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

export function countChapterWords(plainText: string): number {
  return plainText.split(/\s+/).filter(Boolean).length
}

/**
 * ویرایشگر متن چندپاراگرافی نمی‌تواند خط جدید خام HTML را نمایش دهد؛ شکل واردشدهٔ
 * سرور (یک <p> با \n\n میان بندها) به پاراگراف‌های واقعی تبدیل می‌شود تا مرز بندها
 * و نگاشت خروجی Word حفظ شود.
 */
export function chapterHtmlToEditorHtml(html: string): string {
  const trimmed = html.trim()
  const single = /^<p>([^<]*)<\/p>$/.exec(trimmed)
  if (!single || !single[1]!.includes('\n')) return html
  return single[1]!
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${paragraph.split('\n').join('<br>')}</p>`)
    .join('')
}

/** نگاشت فصل واقعی سرور به شکل مورد استفادهٔ ویرایشگر. */
export function chapterToDocument(detail: ChapterDetail, bookTitle: string): DocumentDetail {
  const latest = detail.revisions[0]
  const plainText = latest?.plainText || stripChapterHtml(detail.currentHtml || detail.originalHtml)
  return {
    id: detail.chapter.id,
    title: bookTitle,
    content: chapterHtmlToEditorHtml(detail.currentHtml || detail.originalHtml),
    contentRevision: detail.chapter.currentRevisionId ?? '',
    plainText,
    wordCount: detail.chapter.wordCount,
    overallScore: 100,
    goals: { audience: null, tone: null, format: null },
    isDeleted: false,
    createdAt: latest?.createdAt ?? new Date().toISOString(),
    updatedAt: latest?.createdAt ?? new Date().toISOString(),
    suggestions: [],
  }
}

/** نگاشت خلاصهٔ فصل به بخش کتاب برای ناوبری ویرایشگر. */
export function chapterToChunk(chapter: ChapterSummary): BookChunk {
  return {
    id: chapter.id,
    chapterId: chapter.id,
    chunkIndex: chapter.index,
    chapterTitle: chapter.title,
    wordCount: chapter.wordCount,
    status: chapter.processingStatus === 'Ready' ? 'Completed' : chapter.processingStatus === 'Failed' ? 'Failed' : 'Processing',
    originalText: '',
    editedText: null,
    suggestions: [],
    isReviewed: chapter.isReviewed,
  }
}

/** نگاشت پیشنهاد سرور فصل به پیشنهاد ویرایشگر. */
export function chapterSuggestionToSuggestion(suggestion: ChapterSuggestion, currentRevisionId: string | null): DocumentSuggestion {
  return {
    id: suggestion.id,
    category: suggestion.category,
    categoryKey: CATEGORY_KEYS[suggestion.category] ?? 'correctness',
    status: suggestion.status,
    severity: suggestion.severity,
    title: suggestion.ruleId || suggestion.category,
    ruleId: suggestion.ruleId,
    startOffset: suggestion.start,
    endOffset: suggestion.end,
    originalText: suggestion.originalText,
    suggestedText: suggestion.suggestedText,
    explanation: suggestion.explanation,
    revisionId: suggestion.revisionId,
    source: 'server',
    stale: suggestion.revisionId !== currentRevisionId,
  }
}

/** پیشنهاد سرور فقط وقتی معتبر است که برای نسخهٔ فعلی فصل باشد. */
export function isSuggestionStale(suggestion: DocumentSuggestion, currentRevisionId: string | null): boolean {
  if (suggestion.source !== 'server') return false
  return (suggestion.revisionId ?? null) !== currentRevisionId
}

export function revisionReasonLabel(reason: ChapterRevisionReason): string {
  switch (reason) {
    case 'Restore':
      return 'بازگردانی'
    case 'Accept':
      return 'پذیرش پیشنهاد'
    case 'Import':
      return 'ورود اولیه'
    default:
      return 'ذخیره'
  }
}
