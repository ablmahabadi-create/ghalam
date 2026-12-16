import { apiDelete, apiDownload, apiGet, apiGetOptional, apiPost, apiPut, apiPutKeepalive, apiUpload, saveBlob } from './client'
import type { DocumentDetail } from '@/types/document'
import type { BookStyleGuide } from '@/lib/proofreading/book-style-guide'
import type {
  BookChunk,
  ChapterAnalysis,
  ChapterDetail,
  ChapterRevision,
  ChapterSuggestionDecision,
  ChapterSummary,
  BookDocumentSummary,
  BookStatus,
  EditorPosition,
  EditorResumePoint,
} from '@/types/book'

/** بارگذاری فایل docx کتاب و ورود آن به صف پردازش. */
export function uploadBook(file: File): Promise<BookDocumentSummary> {
  const formData = new FormData()
  formData.append('file', file, file.name)
  return apiUpload<BookDocumentSummary>('/api/books/upload', formData)
}

/** فهرست کتاب‌های کاربر جاری؛ با فیلتر سطل زباله. */
export function listBooks(params: { trash?: boolean } = {}): Promise<BookDocumentSummary[]> {
  return apiGet<BookDocumentSummary[]>(`/api/books${params.trash ? '?trash=true' : ''}`)
}

/** انتقال کتاب به سطل زباله یا حذف دائمی. */
export function deleteBook(id: string, permanent = false): Promise<null> {
  return apiDelete<null>(`/api/books/${id}?permanent=${permanent ? 'true' : 'false'}`)
}

/** بازگردانی کتاب از سطل زباله. */
export function restoreBook(id: string): Promise<null> {
  return apiPost<null>(`/api/books/${id}/restore`)
}

/** وضعیت پردازش کتاب همراه درصد پیشرفت. */
export function getBookStatus(id: string): Promise<BookStatus> {
  return apiGet<BookStatus>(`/api/books/${id}/status`)
}

export function getBookStyleGuide(id: string): Promise<BookStyleGuide> {
  return apiGet<BookStyleGuide>(`/api/books/${id}/style-guide`)
}

export function updateBookStyleGuide(id: string, guide: BookStyleGuide): Promise<BookStyleGuide> {
  return apiPut<BookStyleGuide>(`/api/books/${id}/style-guide`, {
    virastarEnabled: guide.virastarEnabled,
    compoundsEnabled: guide.compoundsEnabled,
    protectedTerms: guide.protectedTerms,
    expectedRevision: guide.revision,
  })
}

/** فهرست چانک‌های کتاب همراه پیشنهادها. */
export function getBookChunks(id: string): Promise<BookChunk[]> {
  return apiGet<BookChunk[]>(`/api/books/${id}/chunks`)
}

export function getChapters(bookId: string): Promise<ChapterSummary[]> {
  return apiGet<ChapterSummary[]>(`/api/books/${bookId}/chapters`)
}

export function getChapter(bookId: string, chapterId: string): Promise<ChapterDetail> {
  return apiGet<ChapterDetail>(`/api/books/${bookId}/chapters/${chapterId}`)
}

export function saveChapter(bookId: string, chapterId: string, input: { html: string; expectedRevisionId: string | null; title?: string }): Promise<ChapterDetail> {
  return apiPut<ChapterDetail>(`/api/books/${bookId}/chapters/${chapterId}`, input)
}

export function listChapterRevisions(bookId: string, chapterId: string): Promise<ChapterRevision[]> {
  return apiGet<ChapterRevision[]>(`/api/books/${bookId}/chapters/${chapterId}/revisions`)
}

export function restoreChapterRevision(bookId: string, chapterId: string, revisionId: string, expectedRevisionId: string | null): Promise<ChapterDetail> {
  return apiPost<ChapterDetail>(`/api/books/${bookId}/chapters/${chapterId}/revisions/${revisionId}/restore`, { expectedRevisionId })
}

export function analyzeChapter(bookId: string, chapterId: string): Promise<ChapterAnalysis> {
  return apiPost<ChapterAnalysis>(`/api/books/${bookId}/chapters/${chapterId}/analyze`)
}

export function acceptChapterSuggestion(bookId: string, chapterId: string, suggestionId: string, html: string, expectedRevisionId: string): Promise<ChapterSuggestionDecision> {
  return apiPost<ChapterSuggestionDecision>(`/api/books/${bookId}/chapters/${chapterId}/suggestions/${suggestionId}/accept`, { html, expectedRevisionId })
}

export function dismissChapterSuggestion(bookId: string, chapterId: string, suggestionId: string): Promise<ChapterSuggestionDecision> {
  return apiPost<ChapterSuggestionDecision>(`/api/books/${bookId}/chapters/${chapterId}/suggestions/${suggestionId}/dismiss`)
}

export function openBookChunkEditor(bookId: string, chunkId: string): Promise<DocumentDetail> {
  return apiPost<DocumentDetail>(`/api/documents/book-chunks/${bookId}/${chunkId}`)
}

export function updateBookProgress(bookId: string, lastEditedChunkIndex: number, isReviewed?: boolean): Promise<BookStatus> {
  return apiPut<BookStatus>(`/api/books/${bookId}/progress`, { lastEditedChunkIndex, isReviewed })
}


/** دریافت فایل نهایی docx ویراسته و ذخیرهٔ آن. */
export async function downloadBookExport(id: string, title: string, fonts: { body?: string; heading?: string } = {}): Promise<void> {
  const params = new URLSearchParams()
  if (fonts.body) params.set('bodyFont', fonts.body)
  if (fonts.heading) params.set('headingFont', fonts.heading)
  const query = params.toString()
  const { blob, fileName } = await apiDownload(`/api/books/${id}/export${query ? `?${query}` : ''}`, `${title}.docx`)
  saveBlob(blob, fileName)
}

/** ثبت جای دقیق کار برای ادامه در نشست بعد. */
export function updateBookPosition(id: string, position: EditorPosition): Promise<BookStatus> {
  return apiPut<BookStatus>(`/api/books/${id}/position`, position)
}

/** ثبت نقطهٔ کار هنگام بستن صفحه؛ پاسخ بررسی نمی‌شود. */
export function updateBookPositionOnExit(id: string, position: EditorPosition): void {
  apiPutKeepalive(`/api/books/${id}/position`, position)
}

/** آخرین کتابی که کاربر در آن بوده است؛ null یعنی هنوز کتابی باز نشده است. */
export function getResumePoint(): Promise<EditorResumePoint | null> {
  return apiGetOptional<EditorResumePoint>('/api/books/resume')
}
