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
}

/** اهداف نگارشی سند. */
export interface DocumentGoals {
  audience: string | null
  tone: string | null
  format: string | null
}

/** کارت فهرست اسناد. */
export interface DocumentSummary {
  id: string
  title: string
  preview: string
  wordCount: number
  overallScore: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

/** جزئیات کامل سند. */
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

/** پاسخ کامل تحلیل. */
export interface AnalysisResult {
  documentId: string
  overallScore: number
  categories: CategoryScore[]
  metrics: AnalysisMetrics
  suggestions: DocumentSuggestion[]
  analyzedAt: string
}

/** پاسخ پذیرش یا رد پیشنهاد. */
export interface SuggestionDecision {
  suggestion: DocumentSuggestion
  overallScore: number
  suggestions: DocumentSuggestion[]
}

/** نسخهٔ تاریخی سند. */
export interface DocumentVersionSummary {
  id: string
  documentId: string
  documentTitle: string
  versionNumber: number
  wordCount: number
  overallScore: number
  changeNote: string | null
  createdAt: string
}

/** محتوای کامل یک نسخه. */
export interface DocumentVersionDetail extends DocumentVersionSummary {
  title: string
  content: string
  plainText: string
}

/** پاسخ بازنویسی. */
export interface RewriteResult {
  mode: string
  originalText: string
  rewrittenText: string
  appliedChanges: number
  provider: string
  note: string
}

/** یک تطابق متنی با سند دیگر. */
export interface SimilarityMatch {
  documentId: string
  title: string
  similarity: number
}

/** عامل مؤثر در سنجهٔ متن ماشینی. */
export interface AiFactor {
  key: string
  label: string
  value: number
  description: string
}

/** نتیجهٔ تب سرقت ادبی و هوش مصنوعی. */
export interface InsightsResult {
  similarity: {
    matches: SimilarityMatch[]
    note: string
  }
  aiDetection: {
    score: number
    label: string
    note: string
    factors: AiFactor[]
  }
}

/** حالت‌های بازنویسی. */
export type RewriteMode = 'improve' | 'formal' | 'concise' | 'summarize'
