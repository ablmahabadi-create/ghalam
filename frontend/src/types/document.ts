/** دستهٔ پیشنهاد؛ کلیدها با بک‌اند هم‌راستا هستند. */
export type SuggestionCategory = 'Correctness' | 'Clarity' | 'Engagement' | 'Delivery'

/** کلید کوچک دسته برای رنگ‌بندی. */
export type CategoryKey = 'correctness' | 'clarity' | 'engagement' | 'delivery'

/** وضعیت بررسی پیشنهاد. */
export type SuggestionStatus = 'Pending' | 'Accepted' | 'Dismissed'

/** درجهٔ اهمیت پیشنهاد. */
export type SuggestionSeverity = 'Low' | 'Medium' | 'High'

/** یک پیشنهاد ویرایشی روی بازه‌ای از متن ساده. */
export interface DocumentSuggestion {
  id: string
  category: SuggestionCategory
  categoryKey: CategoryKey
  status: SuggestionStatus
  severity: SuggestionSeverity
  title: string
  ruleId: string
  startOffset: number
  endOffset: number
  originalText: string
  suggestedText: string
  explanation: string
  /** نسخهٔ فصلی که پیشنهاد سرور برای آن ساخته شده است. */
  revisionId?: string | null
  /** local = بررسی محلی مرورگر؛ server = پیشنهاد ذخیره‌شده در سرور. */
  source?: 'local' | 'server'
  /** فقط برای پیشنهاد سرور: برای نسخهٔ فعلی فصل نیست. */
  stale?: boolean
}

/** اهداف نگارشی (فقط ترجیح محلی ویرایشگر). */
export interface DocumentGoals {
  audience: string | null
  tone: string | null
  format: string | null
}

/** شکل مشترک ویرایشگر برای محتوای یک فصل. */
export interface DocumentDetail {
  id: string
  title: string
  content: string
  contentRevision: string
  plainText: string
  wordCount: number
  overallScore: number
  goals: DocumentGoals
  isDeleted: boolean
  createdAt: string
  updatedAt: string
  suggestions: DocumentSuggestion[]
}

/** امتیاز یک دسته. */
export interface CategoryScore {
  category: SuggestionCategory
  categoryKey: CategoryKey
  score: number
  issueCount: number
}

/** سنجه‌های آماری متن. */
export interface AnalysisMetrics {
  words: number
  sentences: number
  paragraphs: number
  averageSentenceLength: number
  readingTimeMinutes: number
  longSentences: number
  lexicalDiversity: number
}
