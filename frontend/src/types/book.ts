/** وضعیت چرخهٔ عمر کتاب؛ با BookDocumentStatus بک‌اند هم‌راستا است. */
export type BookDocumentStatus = 'Uploaded' | 'Chunking' | 'Processing' | 'Ready' | 'Failed'

/** وضعیت پردازش یک چانک. */
export type BookChunkStatus = 'Pending' | 'Processing' | 'Completed' | 'Failed'

/** دستهٔ پیشنهاد ویرایشی. */
export type BookSuggestionCategory = 'Correctness' | 'Clarity' | 'Engagement' | 'Delivery'

/** وضعیت بررسی پیشنهاد. */
export type BookSuggestionStatus = 'Pending' | 'Accepted' | 'Dismissed'
export type ChapterProcessingStatus = 'Pending' | 'Processing' | 'Ready' | 'Failed'
export type ChapterRevisionReason = 'Save' | 'Restore' | 'Accept' | 'Import'
export type ChapterSuggestionSeverity = 'Low' | 'Medium' | 'High'
export type ChapterSuggestionSource = 'Rule' | 'Llm'

export interface ChapterSummary {
  id: string
  bookId: string
  index: number
  title: string
  wordCount: number
  isReviewed: boolean
  processingStatus: ChapterProcessingStatus
  currentRevisionId: string | null
}

export interface ChapterRevision {
  id: string
  chapterId: string
  html: string
  plainText: string
  createdByUserId: string | null
  createdAt: string
  reason: ChapterRevisionReason
  parentRevisionId: string | null
}

export interface ChapterDetail {
  chapter: ChapterSummary
  originalHtml: string
  currentHtml: string
  revisions: ChapterRevision[]
}

export interface ChapterSuggestion {
  id: string
  revisionId: string | null
  category: BookSuggestionCategory
  severity: ChapterSuggestionSeverity
  start: number
  end: number
  originalText: string
  suggestedText: string
  explanation: string
  status: BookSuggestionStatus
  source: ChapterSuggestionSource
  ruleId: string
}

export interface ChapterAnalysis {
  overallScore: number
  metrics: {
    words: number
    sentences: number
    paragraphs: number
    averageSentenceLength: number
    readingTimeMinutes: number
    longSentences: number
    lexicalDiversity: number
  }
  suggestions: ChapterSuggestion[]
}

export interface ChapterSuggestionDecision {
  suggestionId: string
  status: BookSuggestionStatus
  currentRevisionId: string | null
}

/** خلاصهٔ کتاب پس از بارگذاری. */
export interface BookDocumentSummary {
  id: string
  title: string
  status: BookDocumentStatus
  totalChunks: number
  processedChunks: number
  errorMessage: string | null
  createdAtUtc: string
}

/** وضعیت پردازش کتاب با درصد پیشرفت. */
export interface BookStatus {
  id: string
  title: string
  status: BookDocumentStatus
  totalChunks: number
  processedChunks: number
  progressPercent: number
  lastEditedChunkIndex: number
  errorMessage: string | null
  editorCursorOffset: number
  editorScrollRatio: number
  lastOpenedAtUtc: string | null
  lastOpenedChapterId?: string | null
}

/** جای دقیق ادامهٔ کار در آخرین کتاب بازشده. */
export interface EditorResumePoint {
  bookId: string
  title: string
  status: BookDocumentStatus
  chunkIndex: number
  chunkTitle: string | null
  totalChunks: number
  cursorOffset: number
  scrollRatio: number
  lastOpenedAtUtc: string
  chapterId?: string | null
}

/** موقعیت ثبت‌شده در ویرایشگر برای ادامه در نشست بعد. */
export type EditorPosition = {
  cursorOffset: number
  scrollRatio: number
} & ({ chapterId: string; chunkIndex?: never } | { chunkIndex: number; chapterId?: never })

/** یک پیشنهاد ویرایشی روی بازه‌ای از متن چانک. */
export interface ChunkSuggestion {
  id: string
  category: BookSuggestionCategory
  status: BookSuggestionStatus
  startOffset: number
  endOffset: number
  originalText: string
  suggestedText: string
  explanation: string
}

/** چانک کتاب همراه متن اصلی، متن ویراسته و پیشنهادها. */
export interface BookChunk {
  chapterId?: string | null
  id: string
  chunkIndex: number
  chapterTitle: string
  wordCount: number
  status: BookChunkStatus
  originalText: string
  editedText: string | null
  suggestions: ChunkSuggestion[]
  isReviewed: boolean
}

/** نتیجهٔ تصمیم دربارهٔ یک پیشنهاد. */
export interface SuggestionDecision {
  suggestionId: string
  status: BookSuggestionStatus
  editedText: string
}
