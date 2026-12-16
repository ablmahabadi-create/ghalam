import { apiDelete, apiDownload, apiGet, apiPost, apiPut, apiUpload, saveBlob } from './client'
import type {
  AnalysisResult,
  AnalysisMetrics,
  DocumentDetail,
  DocumentGoals,
  DocumentSummary,
  DocumentVersionDetail,
  DocumentVersionSummary,
  InsightsResult,
  RewriteMode,
  RewriteResult,
  SuggestionDecision,
} from '@/types/document'

/** فهرست اسناد کاربر؛ با جستجو و فیلتر سطل زباله. */
export function listDocuments(params: { search?: string; trash?: boolean } = {}): Promise<DocumentSummary[]> {
  const query = new URLSearchParams()
  if (params.search?.trim()) query.set('search', params.search.trim())
  if (params.trash) query.set('trash', 'true')
  const suffix = query.toString()

  return apiGet<DocumentSummary[]>(`/api/documents${suffix ? `?${suffix}` : ''}`)
}

/** جزئیات سند همراه پیشنهادهای باز. */
export function getDocument(id: string): Promise<DocumentDetail> {
  return apiGet<DocumentDetail>(`/api/documents/${id}`)
}

/** ایجاد سند جدید. */
export function createDocument(payload: { title?: string; content?: string }): Promise<DocumentDetail> {
  return apiPost<DocumentDetail>('/api/documents', payload)
}

/** بارگذاری فایل docx یا txt. */
export function uploadDocument(file: File): Promise<DocumentDetail> {
  const formData = new FormData()
  formData.append('file', file, file.name)
  return apiUpload<DocumentDetail>('/api/documents/upload', formData)
}

/** خروجی docx سند و ذخیرهٔ آن. */
export async function downloadDocument(id: string, title: string): Promise<void> {
  const { blob, fileName } = await apiDownload(`/api/documents/${id}/download`, `${title}.docx`)
  saveBlob(blob, fileName)
}

/** به‌روزرسانی سند. */
export function updateDocument(
  id: string,
  payload: { title?: string; content?: string; goals?: DocumentGoals; expectedContent?: string; expectedRevision?: string },
): Promise<DocumentDetail> {
  return apiPut<DocumentDetail>(`/api/documents/${id}`, payload)
}

/** حذف نرم یا دائمی سند. */
export function deleteDocument(id: string, permanent = false): Promise<null> {
  return apiDelete<null>(`/api/documents/${id}?permanent=${permanent ? 'true' : 'false'}`)
}

/** بازگردانی سند از سطل زباله. */
export function restoreDocument(id: string): Promise<DocumentDetail> {
  return apiPost<DocumentDetail>(`/api/documents/${id}/restore`)
}

/** تاریخچهٔ نسخه‌های یک سند. */
export function listVersions(id: string): Promise<DocumentVersionSummary[]> {
  return apiGet<DocumentVersionSummary[]>(`/api/documents/${id}/versions`)
}

/** آخرین نسخه‌های همهٔ اسناد. */
export function listRecentVersions(take = 40): Promise<DocumentVersionSummary[]> {
  return apiGet<DocumentVersionSummary[]>(`/api/documents/versions?take=${take}`)
}

/** محتوای کامل یک نسخه. */
export function getVersion(id: string, versionId: string): Promise<DocumentVersionDetail> {
  return apiGet<DocumentVersionDetail>(`/api/documents/${id}/versions/${versionId}`)
}

/** بازگردانی سند به یک نسخه. */
export function restoreVersion(id: string, versionId: string, expectedContent?: string, expectedRevision?: string): Promise<DocumentDetail> {
  return apiPost<DocumentDetail>(`/api/documents/${id}/versions/${versionId}/restore`, { expectedContent, expectedRevision })
}

/** تحلیل سند و دریافت پیشنهادها. */
export function analyzeDocument(id: string): Promise<AnalysisResult> {
  return apiPost<AnalysisResult>(`/api/documents/${id}/analyze`)
}

/** پذیرش پیشنهاد همراه محتوای جدید ویرایشگر. */
export function acceptSuggestion(
  id: string,
  suggestionId: string,
  content: string,
): Promise<SuggestionDecision> {
  return apiPost<SuggestionDecision>(`/api/documents/${id}/suggestions/${suggestionId}/accept`, {
    content,
  })
}

/** رد پیشنهاد. */
export function dismissSuggestion(id: string, suggestionId: string): Promise<SuggestionDecision> {
  return apiPost<SuggestionDecision>(`/api/documents/${id}/suggestions/${suggestionId}/dismiss`)
}

/** بازنویسی متن سند. */
export function rewriteDocument(id: string, mode: RewriteMode): Promise<RewriteResult> {
  return apiPost<RewriteResult>(`/api/documents/${id}/rewrite`, { mode })
}

/** سنجه‌های شباهت و متن ماشینی. */
export function getInsights(id: string): Promise<InsightsResult> {
  return apiGet<InsightsResult>(`/api/documents/${id}/insights`)
}

/** ساخت HTML ساده از متن خام برای بازنویسی. */
export function plainTextToHtml(text: string): string {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  if (paragraphs.length === 0) return '<p></p>'

  return paragraphs.map((line) => `<p>${escapeHtml(line)}</p>`).join('')
}

/** پیش‌نمایش امن متن در رابط کاربری (بدون وابستگی به dangerouslySetInnerHTML). */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** تبدیل امتیاز به برچسب کیفی فارسی. */
export function scoreLabel(score: number): string {
  if (score >= 90) return 'عالی'
  if (score >= 75) return 'خوب'
  if (score >= 60) return 'قابل قبول'
  if (score > 0) return 'نیازمند بازنگری'
  return 'بدون امتیاز'
}

/** سنجه‌های خالی برای حالت پیش از تحلیل. */
export const emptyMetrics: AnalysisMetrics = {
  words: 0,
  sentences: 0,
  paragraphs: 0,
  averageSentenceLength: 0,
  readingTimeMinutes: 0,
  longSentences: 0,
  lexicalDiversity: 0,
}
