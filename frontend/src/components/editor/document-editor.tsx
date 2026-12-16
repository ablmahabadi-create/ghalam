'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { EditorContent, useEditor, type Editor, type JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import { TextSelection } from '@tiptap/pm/state'
import { closeHistory } from '@tiptap/pm/history'

import { EditorTopbar, type SaveState } from '@/components/editor/editor-topbar'
import { EditorToolbar } from '@/components/editor/editor-toolbar'
import { SuggestionPanel, type PanelTab } from '@/components/editor/suggestion-panel'
import { SuggestionBubble } from '@/components/editor/suggestion-bubble'
import { EditorDrawer } from '@/components/editor/editor-drawer'
import { PrintPreviewPanel } from '@/components/editor/print-preview/print-preview-panel'
import { flowStyle } from '@/components/editor/print-preview/print-page'
import { BUILTIN_TEMPLATES, PERSIAN_RAQI_RESEARCH } from '@/lib/print/builtin-templates'
import { templateToPrintSettings } from '@/lib/print/template-converter'
import { loadPrintSettings, MM_TO_PX, savePrintSettings } from '@/lib/print/settings'
import { loadStoredFonts, registerFont } from '@/lib/print/fonts'
import { wordFontForStack } from '@/lib/print/word-font'
import { GoalsDialog, shouldShowGoalsOnNew } from '@/components/editor/goals-dialog'
import { VersionsDialog } from '@/components/editor/versions-dialog'
import { BookStyleGuideDialog } from '@/components/editor/book-style-guide-dialog'
import { SuggestionHighlight, type HighlightState } from '@/components/editor/suggestion-highlight'
import { ConfirmDialog } from '@/components/docs/ui'
import { ErrorBanner } from '@/components/docs/empty-state'
import { useDocumentCreation } from '@/components/docs/use-document-creation'
import { useBookUpload } from '@/features/books/use-book-upload'
import { deleteBook, downloadBookExport, getBookStyleGuide, updateBookPosition, updateBookPositionOnExit, updateBookStyleGuide } from '@/lib/api/books'
import { protectedTermForSuggestion, withProtectedTerm, withoutProtectedTerm, type BookStyleGuide } from '@/lib/proofreading/book-style-guide'
import { ApiError } from '@/lib/api/client'
import { SaveConflictGate } from '@/lib/books/save-conflict-gate'
import { buildTextMap, countWords, editorPositionForPlainOffset, isSuggestionSnapshotCurrent, plainOffsetForEditorPosition, resolveSuggestionRange } from '@/lib/books/text-map'
import { acknowledgeRecoveryDraft, deleteRecoveryDraft, listRecoveryDrafts, recoveryTextPreview, writeRecoveryDraft, type StoredRecoveryDraft } from '@/lib/books/recovery-draft'
import { VIRASTAR_RULE } from '@/lib/proofreading/virastar'
import { COMPOUND_WORD_RULE } from '@/lib/proofreading/compound-words'
import { proofreadBookText, suggestionsOverlap } from '@/lib/proofreading/book-proofreading'
import { loadPersianLexicon, type PersianLexicon } from '@/lib/proofreading/persian-lexicon'
import {
  acceptSuggestion,
  analyzeDocument,
  deleteDocument,
  dismissSuggestion,
  downloadDocument,
  emptyMetrics,
  getDocument,
  plainTextToHtml,
  updateDocument,
} from '@/lib/api/documents'
import type {
  AnalysisMetrics,
  CategoryKey,
  CategoryScore,
  DocumentDetail,
  DocumentGoals,
  DocumentSuggestion,
} from '@/types/document'
import type { BookChunk } from '@/types/book'
import { restoreEditorLineBreaks } from '@/lib/documents/editor-line-breaks'

const DEFAULT_CATEGORIES: CategoryScore[] = [
  { category: 'Correctness', categoryKey: 'correctness', score: 100, issueCount: 0 },
  { category: 'Clarity', categoryKey: 'clarity', score: 100, issueCount: 0 },
  { category: 'Engagement', categoryKey: 'engagement', score: 100, issueCount: 0 },
  { category: 'Delivery', categoryKey: 'delivery', score: 100, issueCount: 0 },
]

/** تبدیل متن جایگزین (با احتمال خط جدید) به محتوای مجاز TipTap. */
function toInsertContent(text: string): string | JSONContent[] {
  const nodes: JSONContent[] = []
  text.split('\n').forEach((part, index) => {
    if (index > 0) nodes.push({ type: 'hardBreak' })
    if (part.length > 0) nodes.push({ type: 'text', text: part })
  })

  return nodes.length > 0 ? nodes : ''
}

function isLocalSuggestion(suggestion: DocumentSuggestion) {
  return suggestion.ruleId === VIRASTAR_RULE || suggestion.ruleId === COMPOUND_WORD_RULE
}

function localSuggestionKey(suggestion: DocumentSuggestion) {
  return JSON.stringify([suggestion.ruleId, suggestion.startOffset, suggestion.originalText, suggestion.suggestedText])
}

/** تخمین زمان مطالعه پیش از اولین تحلیل. */
function estimateReadingMinutes(words: number): number {
  return Math.round((words / 200) * 10) / 10
}

/**
 * ویرایشگر سند به سبک گرامرلی (RTL):
 * نوار بالا، برگهٔ ویرایش با زیرخط رنگی، نوار ابزار پایین و ستون پیشنهادها.
 */
export function DocumentEditor({ initial, book, bookChunk, onBookChunkChange, renderNavigation, onRestore, resumePosition }: {
  initial: DocumentDetail
  book?: { id: string; title: string }
  bookChunk?: BookChunk
  onBookChunkChange?: (chunk: BookChunk) => void
  renderNavigation?: (save: () => Promise<boolean>) => ReactNode
  onRestore: (document: DocumentDetail) => void
  /** جای ذخیره‌شدهٔ مکان‌نما و پیمایش برای ادامهٔ دقیق نشست قبل. */
  resumePosition?: { cursorOffset: number; scrollRatio: number }
}) {
  const router = useRouter()
  const documentId = initial.id
  const {
    creating,
    uploading,
    error: creationError,
    clearError: clearCreationError,
    createDocumentAndOpen,
    uploadAndOpen,
  } = useDocumentCreation()
  const bookUpload = useBookUpload()

  const [title, setTitle] = useState(initial.title)
  const [score, setScore] = useState(initial.overallScore)
  const [suggestions, setSuggestions] = useState<DocumentSuggestion[]>(() =>
    book ? [] : initial.suggestions,
  )
  const [goals, setGoals] = useState<DocumentGoals>(initial.goals)
  const [categories, setCategories] = useState<CategoryScore[]>(DEFAULT_CATEGORIES)
  const [metrics, setMetrics] = useState<AnalysisMetrics>(emptyMetrics)
  const [wordCount, setWordCount] = useState(initial.wordCount)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [analyzing, setAnalyzing] = useState(false)
  const [tab, setTab] = useState<PanelTab>('suggestions')
  const [activeCategory, setActiveCategory] = useState<CategoryKey | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [applyingAll, setApplyingAll] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [goalsOpen, setGoalsOpen] = useState(false)
  const [goalsBusy, setGoalsBusy] = useState(false)
  const [versionsOpen, setVersionsOpen] = useState(false)
  const [styleGuideOpen, setStyleGuideOpen] = useState(false)
  const [styleGuide, setStyleGuide] = useState<BookStyleGuide | null>(null)
  const [styleGuideError, setStyleGuideError] = useState(false)
  const [exceptionNotice, setExceptionNotice] = useState<{ term: string; guide: BookStyleGuide } | null>(null)
  const [undoingException, setUndoingException] = useState(false)
  const [styleGuideRetry, setStyleGuideRetry] = useState(0)
  const bookId = book?.id
  useEffect(() => {
    if (!bookId) return
    let cancelled = false
    setStyleGuide(null)
    setStyleGuideError(false)
    void getBookStyleGuide(bookId).then((guide) => {
      if (!cancelled) setStyleGuide(guide)
    }).catch(() => { if (!cancelled) setStyleGuideError(true) })
    return () => { cancelled = true }
  }, [bookId, styleGuideRetry])
  const [panelOpen, setPanelOpen] = useState(false)
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md')
  const [printOpen, setPrintOpen] = useState(false)
  const [layoutView, setLayoutView] = useState(false)
  const publisherDefaults = useMemo(() => templateToPrintSettings(PERSIAN_RAQI_RESEARCH), [])
  const [printSettings, setPrintSettings] = useState(() => loadPrintSettings(publisherDefaults))
  useEffect(() => savePrintSettings(printSettings), [printSettings])
  useEffect(() => {
    void Promise.all(loadStoredFonts().map((font) => registerFont(font)))
  }, [])
  const initialEditorContent = useMemo(
    () => bookId ? restoreEditorLineBreaks(initial.content) : initial.content,
    [bookId, initial.content],
  )
  const [previewHtml, setPreviewHtml] = useState(initialEditorContent)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const highlightRef = useRef<HighlightState>({ suggestions, activeId: null })
  const [bubbleOpen, setBubbleOpen] = useState(false)
  const [bubbleSuggestion, setBubbleSuggestion] = useState<DocumentSuggestion | null>(null)
  const bubbleAnchorRef = useRef<HTMLElement | null>(null)
  const [suggestionPopupOpen, setSuggestionPopupOpen] = useState(false)
  const [suggestionPopupSuggestion, setSuggestionPopupSuggestion] = useState<DocumentSuggestion | null>(null)
  const [dismissedLocal, setDismissedLocal] = useState<ReadonlySet<string>>(() => new Set())
  const [lexicon, setLexicon] = useState<PersianLexicon>()
  const [lexiconUnavailable, setLexiconUnavailable] = useState(false)

  useEffect(() => {
    let mounted = true
    void loadPersianLexicon().then((data) => {
      if (mounted) setLexicon(data)
    }).catch((cause: unknown) => {
      console.warn('Could not load the Persian proofreading lexicon', cause)
      if (mounted) setLexiconUnavailable(true)
    })
    return () => { mounted = false }
  }, [])
  const updateRef = useRef<(editor: Editor) => void>(() => undefined)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const analyzeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const contentRef = useRef(initial.content)
  const revisionRef = useRef(initial.contentRevision)
  const recoveryChecked = useRef(false)
  // A fresh owner per editor instance avoids shared localStorage keys even when
  // a browser clones sessionStorage while duplicating a tab.
  const [draftOwner] = useState(() => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`)
  const [recoveryDrafts, setRecoveryDrafts] = useState<StoredRecoveryDraft[]>([])
  const [selectedDraftKey, setSelectedDraftKey] = useState('')
  const [draftDeletionNotice, setDraftDeletionNotice] = useState('')
  const [localBackupFailed, setLocalBackupFailed] = useState(false)
  const savingRef = useRef(false)
  const saveQueue = useRef<Promise<boolean>>(Promise.resolve(true))
  const editorRef = useRef<Editor | null>(null)
  const conflictGate = useRef(new SaveConflictGate())
  // نقطهٔ ادامهٔ کار: مکان‌نما و پیمایش صفحه به‌صورت دوره‌ای و در لحظهٔ خروج ذخیره می‌شود.
  const mainScrollRef = useRef<HTMLElement | null>(null)
  const positionTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const selectionHeadRef = useRef<number | null>(null)
  const cursorOffsetRef = useRef(resumePosition?.cursorOffset ?? 0)
  const scrollRatioRef = useRef(resumePosition?.scrollRatio ?? 0)
  const positionRestored = useRef(false)
  const lastSavedPosition = useRef('')
  const [saveConflict, setSaveConflict] = useState<{ local: string; server: DocumentDetail | null; source: 'save' | 'restore' } | null>(null)
  const [loadingConflict, setLoadingConflict] = useState(false)

  const handleContentConflict = useCallback((fallback: string, source: 'save' | 'restore' = 'save') => {
    conflictGate.current.block()
    if (saveTimer.current) clearTimeout(saveTimer.current)
    const currentEditor = editorRef.current
    const local = currentEditor?.getHTML() ?? fallback
    if (!writeRecoveryDraft(documentId, { base: contentRef.current, html: local }, draftOwner)) setLocalBackupFailed(true)
    currentEditor?.setEditable(false, false)
    setSaveConflict({ local, server: null, source })
    setSaveState('error')
    setError('نسخهٔ سرور تغییر کرده است. برای مقایسه، نسخهٔ سرور را دریافت کنید.')
  }, [documentId, draftOwner])

  const persistContent = useCallback(
    (html: string): Promise<boolean> => {
      const generation = conflictGate.current.snapshot()
      const next = saveQueue.current.then(async () => {
      if (!conflictGate.current.canSave(generation)) return false
      if (html === contentRef.current) {
        if (book) acknowledgeRecoveryDraft(documentId, html, html, draftOwner)
        setSaveState('saved')
        return true
      }

      savingRef.current = true
      setSaveState('saving')

      try {
        const saved = await updateDocument(documentId, { content: html, ...(book ? { expectedContent: contentRef.current, expectedRevision: revisionRef.current } : {}) })
        if (book) acknowledgeRecoveryDraft(documentId, contentRef.current, saved.content, draftOwner)
        contentRef.current = saved.content
        revisionRef.current = saved.contentRevision
        setSaveState('saved')
        return true
      } catch (cause) {
        setSaveState('error')
        if (book && cause instanceof ApiError && cause.status === 409) {
          handleContentConflict(html)
        } else {
          setError(cause instanceof Error ? cause.message : 'ذخیرهٔ سند ناموفق بود.')
        }
        return false
      } finally {
        savingRef.current = false
      }
      })
      saveQueue.current = next
      return next
    },
    [book, documentId, draftOwner, handleContentConflict],
  )

  const runAnalysisRef = useRef<() => Promise<void>>(async () => {})

  const scheduleAnalysis = useCallback((delay = 3500) => {
    if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
    analyzeTimer.current = setTimeout(() => {
      void runAnalysisRef.current()
    }, delay)
  }, [])

  const runAnalysis = useCallback(async () => {
    if (book) return
    if (savingRef.current) {
      scheduleAnalysis(900)
      return
    }

    setAnalyzing(true)
    try {
      const result = await analyzeDocument(documentId)
      setSuggestions(result.suggestions)
      setScore(result.overallScore)
      setCategories(result.categories)
      setMetrics(result.metrics)
      setWordCount(result.metrics.words)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تحلیل سند ناموفق بود.')
    } finally {
      setAnalyzing(false)
    }
  }, [book, documentId, scheduleAnalysis])

  runAnalysisRef.current = runAnalysis

  const handleContentChange = useCallback(
    (editor: Editor) => {
      if (conflictGate.current.isBlocked()) {
        const html = editor.getHTML()
        if (!writeRecoveryDraft(documentId, { base: contentRef.current, html }, draftOwner)) setLocalBackupFailed(true)
        setSaveConflict((current) => current ? { ...current, local: html } : current)
        return
      }
      setSaveState('saving')
      if (book) {
        const saved = writeRecoveryDraft(documentId, { base: contentRef.current, html: editor.getHTML() }, draftOwner)
        setLocalBackupFailed(!saved)
      }
      const textMap = buildTextMap(editor.state.doc)
      setWordCount(countWords(textMap.text))
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        void persistContent(editor.getHTML())
      }, 1000)

      // به‌روزرسانی زندهٔ پیش‌نمایش چاپ با تأخیر کوتاه تا تایپ روان بماند.
      if (previewTimer.current) clearTimeout(previewTimer.current)
      previewTimer.current = setTimeout(() => {
        setPreviewHtml(editor.getHTML())
      }, 250)

      if (!book) scheduleAnalysis(3500)
    },
    [book, documentId, draftOwner, persistContent, scheduleAnalysis],
  )

  updateRef.current = handleContentChange

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow' },
        },
      }),
      Placeholder.configure({
        placeholder: 'شروع به نوشتن کنید… قلم آخر همزمان ویرایش می‌کند.',
      }),
      SuggestionHighlight.configure({ getState: () => highlightRef.current }),
    ],
    content: initialEditorContent,
    editorProps: {
      attributes: {
        class: 'min-h-full outline-none',
        dir: 'rtl',
        role: 'textbox',
        'aria-label': 'متن سند',
        'aria-multiline': 'true',
        spellcheck: 'false',
      },
      handleClick: (_view, _pos, event) => {
        const target = event.target as HTMLElement | null
        const element = target?.closest?.('[data-suggestion-id]')
        const id = element?.getAttribute('data-suggestion-id')
        if (!id) return false

        const suggestion = reviewSuggestions.find((item) => item.id === id)
        if (suggestion) {
          bubbleAnchorRef.current = (element as HTMLElement) ?? null
          setSuggestionPopupSuggestion(suggestion)
          setSuggestionPopupOpen(true)
          setActiveId(id)
          setExpandedId(null)
          setTab('suggestions')
          setActiveCategory(null)
        }
        return true


      },
    },
    onUpdate: ({ editor: current }) => {
      updateRef.current(current)
    },
  })

  editorRef.current = editor

  const editorDoc = editor?.state.doc
  const previewTextMap = useMemo(() => editorDoc ? buildTextMap(editorDoc) : null, [editorDoc])
  const localSuggestions = useMemo(() => {
    if (!previewTextMap || (book && !styleGuide)) return []
    return proofreadBookText(previewTextMap, lexicon, book ? styleGuide ?? undefined : undefined)
  }, [previewTextMap, lexicon, book, styleGuide])
  const reviewSuggestions = useMemo(() => [
    ...localSuggestions.filter((item) => !dismissedLocal.has(localSuggestionKey(item))),
    ...suggestions.filter((item) => !localSuggestions.some((local) => suggestionsOverlap(local, item))),
  ], [localSuggestions, suggestions, dismissedLocal])

  const flushSave = useCallback(async () => {
    if (recoveryDrafts.length > 0 || conflictGate.current.isBlocked()) return false
    if (saveTimer.current) clearTimeout(saveTimer.current)
    return editor ? persistContent(editor.getHTML()) : true
  }, [recoveryDrafts, editor, persistContent])

  useEffect(() => {
    if (!editor || !book || recoveryChecked.current) return
    recoveryChecked.current = true
    const drafts = listRecoveryDrafts(documentId).filter((draft) => draft.html !== contentRef.current)
    if (drafts.length === 0) return
    editor.setEditable(false, false)
    setRecoveryDrafts(drafts)
    setSelectedDraftKey(drafts[0]!.key)
  }, [book, documentId, editor])

  useEffect(() => {
    if (!editor || !book) return
    const flushPending = () => {
      if (editor.getHTML() !== contentRef.current && recoveryDrafts.length === 0) void flushSave()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushPending()
    }
    window.addEventListener('online', flushPending)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('online', flushPending)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [book, recoveryDrafts, editor, flushSave])

  // همگام‌سازی زیرخط‌ها با وضعیت پنل
  useEffect(() => {
    highlightRef.current = { suggestions: reviewSuggestions, activeId }
    if (editor) {
      editor.view.dispatch(editor.state.tr.setMeta('suggestion-refresh', true))
    }
  }, [reviewSuggestions, activeId, editor])

  // ادامه از همان جای نشست قبل: بازگرداندن مکان‌نما و پیمایش ذخیره‌شده.
  useEffect(() => {
    if (!editor || positionRestored.current) return
    positionRestored.current = true
    const position = resumePosition

    const restoreScroll = () => {
      const element = mainScrollRef.current
      if (!element || !position) return
      const max = element.scrollHeight - element.clientHeight
      if (max > 0) element.scrollTop = Math.min(1, Math.max(0, position.scrollRatio)) * max
    }

    if (position && position.cursorOffset > 0) {
      const map = buildTextMap(editor.state.doc)
      const at = editorPositionForPlainOffset(map, position.cursorOffset)
      if (at !== null && at <= editor.state.doc.content.size) {
        editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, at)))
      }
    }
  }, [book, bookChunk, editor, resumePosition])

  // ذخیرهٔ جای کار با تأخیر کوتاه تا حرکت مکان‌نما و پیمایش، درخواست پی‌درپی نسازد.
  const queuePositionSave = useCallback(() => {
    if (!book || !bookChunk) return
    if (positionTimer.current) clearTimeout(positionTimer.current)
    positionTimer.current = setTimeout(() => {
      const current = editorRef.current
      if (current && selectionHeadRef.current !== null) {
        cursorOffsetRef.current = plainOffsetForEditorPosition(buildTextMap(current.state.doc), selectionHeadRef.current)
      }
      const body = {
        ...(bookChunk.chapterId ? { chapterId: bookChunk.chapterId } : { chunkIndex: bookChunk.chunkIndex }),
        cursorOffset: cursorOffsetRef.current,
        scrollRatio: Math.round(scrollRatioRef.current * 1000) / 1000,
      }
      const key = `${bookChunk.chapterId ?? bookChunk.chunkIndex}:${body.cursorOffset}:${body.scrollRatio}`
      if (key === lastSavedPosition.current) return
      lastSavedPosition.current = key
      void updateBookPosition(book.id, body).catch(() => undefined)
    }, 1800)
  }, [book, bookChunk])

  useEffect(() => {
    if (!editor || !book || !bookChunk) return
    const onSelection = () => {
      selectionHeadRef.current = editor.state.selection.head
      queuePositionSave()
    }
    editor.on('selectionUpdate', onSelection)
    return () => { editor.off('selectionUpdate', onSelection) }
  }, [book, bookChunk, editor, queuePositionSave])

  useEffect(() => {
    if (!book || !bookChunk) return
    const flushPosition = () => {
      if (positionTimer.current) clearTimeout(positionTimer.current)
      const current = editorRef.current
      if (current && selectionHeadRef.current !== null) {
        cursorOffsetRef.current = plainOffsetForEditorPosition(buildTextMap(current.state.doc), selectionHeadRef.current)
      }
      updateBookPositionOnExit(book.id, {
        ...(bookChunk.chapterId ? { chapterId: bookChunk.chapterId } : { chunkIndex: bookChunk.chunkIndex }),
        cursorOffset: cursorOffsetRef.current,
        scrollRatio: scrollRatioRef.current,
      })
    }
    const onVisibility = () => { if (document.visibilityState === 'hidden') flushPosition() }
    window.addEventListener('pagehide', flushPosition)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flushPosition)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [book, bookChunk])

  // تحلیل نخستین و پاک‌سازی تایمرها
  useEffect(() => {
    if (!book) void runAnalysis()

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
      if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
      if (titleTimer.current) clearTimeout(titleTimer.current)
      if (previewTimer.current) clearTimeout(previewTimer.current)
      if (positionTimer.current) clearTimeout(positionTimer.current)
    }
  }, [book, runAnalysis])

  // نمایش پنجرهٔ اهداف برای سند تازه (مطابق ترجیح کاربر)
  useEffect(() => {
    const hasGoals = Boolean(initial.goals.audience || initial.goals.tone || initial.goals.format)
    if (hasGoals || initial.wordCount > 0) return
    if (!shouldShowGoalsOnNew()) return

    setGoalsOpen(true)
  }, [initial.goals, initial.wordCount])

  const commitTitle = useCallback(async () => {
    if (titleTimer.current) clearTimeout(titleTimer.current)

    const next = title.trim() || 'سند بدون عنوان'
    if (next === initial.title) return

    try {
      await updateDocument(documentId, { title: next })
      setTitle(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ذخیرهٔ عنوان ناموفق بود.')
    }
  }, [documentId, initial.title, title])

  const handleTitleChange = useCallback(
    (value: string) => {
      setTitle(value)
      if (titleTimer.current) clearTimeout(titleTimer.current)
      titleTimer.current = setTimeout(() => {
        void commitTitle()
      }, 1200)
    },
    [commitTitle],
  )

  const scrollToSuggestion = useCallback(
    (suggestion: DocumentSuggestion) => {
      if (!editor) return
      const range = resolveSuggestionRange(buildTextMap(editor.state.doc), suggestion)
      if (!range) return

      const { state, view } = editor
      // انتخاب کل محدوده پیشنهاد و اسکرول به آن
      view.dispatch(
        state.tr
          .setSelection(TextSelection.create(state.doc, range.from, range.to))
          .scrollIntoView(),
      )
      setActiveId(suggestion.id)
      setExpandedId(suggestion.id)

      // هایلایت موقت پس از ۱.۲ ثانیه را حذف می‌کنیم (unterline effects از طریق CSS مدیریت می‌شود)
      const highlightTimer = setTimeout(() => {
        setActiveId(null)
      }, 1200)
      return () => clearTimeout(highlightTimer)
    },
    [editor],
  )

  const handleAcceptAll = useCallback(async () => {
    if (!editor || !book || !bookChunk || applyingAll || busyId || reviewSuggestions.length === 0) return
    setApplyingAll(true)
    setError(null)

    try {
      const { state, view } = editor
      const map = buildTextMap(state.doc)
      if (!isSuggestionSnapshotCurrent(previewTextMap?.text, map)) {
        throw new Error('متن پس از نمایش پیشنهادها تغییر کرده است؛ پیشنهادهای تازه را بررسی کنید.')
      }
      const edits = reviewSuggestions.map((suggestion) => {
        const range = resolveSuggestionRange(map, suggestion)
        if (!range) throw new Error('یکی از پیشنهادها با متن فعلی هم‌خوان نیست. فهرست پیشنهادها را دوباره بررسی کنید.')
        return { ...range, text: suggestion.suggestedText }
      }).sort((first, second) => second.from - first.from || second.to - first.to)

      const transaction = closeHistory(state.tr)
      let nextStart = state.doc.content.size
      for (const { from, to, text } of edits) {
        if (to > nextStart) throw new Error('بعضی پیشنهادها روی یک بخش از متن‌اند. ابتدا یکی از آن‌ها را جداگانه اعمال کنید.')
        nextStart = from
        if (!text.includes('\n')) {
          transaction.insertText(text, from, to)
          continue
        }
        const marks = state.doc.resolve(from).marks()
        const nodes = text.split('\n').flatMap((line, index) => [
          ...(index > 0 ? [state.schema.nodes.hardBreak!.create()] : []),
          ...(line ? [state.schema.text(line, marks)] : []),
        ])
        transaction.replaceWith(from, to, nodes)
      }

      view.dispatch(transaction)
      if (saveTimer.current) clearTimeout(saveTimer.current)
      const updatedText = buildTextMap(editor.state.doc).text
      setExpandedId(null)
      setActiveId(null)
      if (await persistContent(editor.getHTML())) onBookChunkChange?.({ ...bookChunk, editedText: updatedText })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'اعمال پیشنهادهای بخش ناموفق بود.')
    } finally {
      setApplyingAll(false)
    }
  }, [editor, book, bookChunk, applyingAll, busyId, reviewSuggestions, previewTextMap, persistContent, onBookChunkChange])

  const handleAccept = useCallback(
    async (suggestion: DocumentSuggestion) => {
      if (!editor) return
      setBusyId(suggestion.id)
      setError(null)

      try {
        if (book && bookChunk) {
          const map = buildTextMap(editor.state.doc)
          if (!isSuggestionSnapshotCurrent(previewTextMap?.text, map)) {
            throw new Error('متن پس از نمایش پیشنهاد تغییر کرده است؛ پیشنهادهای تازه را بررسی کنید.')
          }
          const range = resolveSuggestionRange(map, suggestion)
          if (!range) throw new Error('این پیشنهاد با متن فعلی هم‌خوان نیست؛ بخش را دوباره باز کنید.')
          if (suggestion.suggestedText.includes('\n')) {
            const applied = editor.commands.insertContentAt(range, toInsertContent(suggestion.suggestedText))
            if (!applied) throw new Error('این پیشنهاد روی بخش انتخاب‌شده اعمال نشد.')
          } else {
            editor.view.dispatch(editor.state.tr.insertText(suggestion.suggestedText, range.from, range.to))
          }
          if (saveTimer.current) clearTimeout(saveTimer.current)
          if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
          const updatedHtml = editor.getHTML()
          const updatedText = buildTextMap(editor.state.doc).text
          if (!await persistContent(updatedHtml)) return
          const updatedChunk = {
            ...bookChunk,
            editedText: updatedText,
          }
          onBookChunkChange?.(updatedChunk)
          setExpandedId(null)
          setActiveId(null)
          return
        }

        const range = resolveSuggestionRange(buildTextMap(editor.state.doc), suggestion)
        if (!range) {
          setError('این پیشنهاد در متن فعلی پیدا نشد. شاید متن تغییر کرده باشد.')
          setBusyId(null)
          return
        }

        editor
          .chain()
          .focus()
          .insertContentAt({ from: range.from, to: range.to }, toInsertContent(suggestion.suggestedText))
          .run()

        if (saveTimer.current) clearTimeout(saveTimer.current)
        if (analyzeTimer.current) clearTimeout(analyzeTimer.current)
        if (isLocalSuggestion(suggestion)) {
          if (await persistContent(editor.getHTML())) scheduleAnalysis(0)
          setExpandedId(null)
          setActiveId(null)
          return
        }
        contentRef.current = editor.getHTML()

        const decision = await acceptSuggestion(documentId, suggestion.id, editor.getHTML())
        setSuggestions(decision.suggestions)
        setScore(decision.overallScore)
        setSaveState('saved')
        setExpandedId(null)
        setActiveId(null)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'پذیرش پیشنهاد ناموفق بود.')
      } finally {
        setBusyId(null)
      }
    },
    [book, bookChunk, documentId, editor, onBookChunkChange, persistContent, previewTextMap, scheduleAnalysis],
  )

  const handleDismiss = useCallback(
    async (suggestion: DocumentSuggestion) => {
      setBusyId(suggestion.id)
      setError(null)

      try {
        if (isLocalSuggestion(suggestion)) {
          setDismissedLocal((current) => new Set([...current, localSuggestionKey(suggestion)]))
          setExpandedId(null)
          setActiveId(null)
          return
        }
        const decision = await dismissSuggestion(documentId, suggestion.id)
        setSuggestions(decision.suggestions)
        setExpandedId(null)
        setActiveId(null)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'رد پیشنهاد ناموفق بود.')
      } finally {
        setBusyId(null)
      }
  },
    [documentId],
  )

  const handleException = useCallback(
    async (suggestion: DocumentSuggestion) => {
      if (!book || !styleGuide || !previewTextMap) return
      const term = protectedTermForSuggestion(previewTextMap.text, suggestion)
      if (!term) {
        setError('برای این پیشنهاد عبارت روشنی پیدا نشد که استثنا شود.')
        return
      }
      const next = withProtectedTerm(styleGuide, term)
      if (!next) {
        setError(styleGuide.protectedTerms.includes(term)
          ? `«${term}» از قبل در این کتاب استثنا شده است.`
          : 'فهرست استثناهای این کتاب پر شده است (حداکثر ۱۰۰ مورد).')
        return
      }

      setBusyId(suggestion.id)
      setError(null)
      try {
        let saved: BookStyleGuide
        try {
          saved = await updateBookStyleGuide(book.id, next)
        } catch (cause) {
          // اگر شیوه‌نامه در جای دیگری تغییر کرده باشد، یک‌بار با نسخهٔ تازه ادغام می‌کنیم.
          if (!(cause instanceof ApiError) || cause.status !== 409) throw cause
          const latest = await getBookStyleGuide(book.id)
          const merged = withProtectedTerm(latest, term)
          if (!merged) throw new Error('شیوه‌نامهٔ کتاب هم‌زمان تغییر کرده و این عبارت هم‌اکنون در فهرست است. یک‌بار دیگر تلاش کنید.')
          saved = await updateBookStyleGuide(book.id, merged)
        }
        setStyleGuide(saved)
        setExceptionNotice({ term, guide: saved })
        setExpandedId(null)
        setActiveId(null)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'ثبت استثنا ناموفق بود.')
      } finally {
        setBusyId(null)
      }
    },
    [book, previewTextMap, styleGuide],
  )

  const undoException = useCallback(async () => {
    if (!book || !exceptionNotice) return
    setUndoingException(true)
    setError(null)
    try {
      const saved = await updateBookStyleGuide(book.id, withoutProtectedTerm(exceptionNotice.guide, exceptionNotice.term))
      setStyleGuide(saved)
      setExceptionNotice(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'واگردانی استثنا ناموفق بود.')
    } finally {
      setUndoingException(false)
    }
  }, [book, exceptionNotice])

  const saveGoals = useCallback(
    async (next: DocumentGoals) => {
      setGoalsBusy(true)
      try {
        await updateDocument(documentId, { goals: next })
        setGoals(next)
        setGoalsOpen(false)
        await runAnalysis()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'ذخیرهٔ اهداف ناموفق بود.')
      } finally {
        setGoalsBusy(false)
      }
    },
    [documentId, runAnalysis],
  )

  const applyRewrite = useCallback(
    async (text: string) => {
      const html = plainTextToHtml(text)
      editor?.commands.setContent(html)
      if (await persistContent(html)) await runAnalysis()
    },
    [editor, persistContent, runAnalysis],
  )

  const handleDownload = useCallback(async () => {
    try {
      if (!(await flushSave())) return
      if (book) {
        const fonts = loadStoredFonts()
        const [body, heading] = await Promise.all([
          wordFontForStack(printSettings.body.fontFamily, fonts),
          wordFontForStack(printSettings.headings.fontFamily, fonts),
        ])
        await downloadBookExport(book.id, book.title, { body, heading })
      } else await downloadDocument(documentId, title)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دانلود سند ناموفق بود.')
    }
  }, [book, documentId, flushSave, title, printSettings])

  const handleDelete = useCallback(async () => {
    setDeleting(true)
    try {
      if (!(await flushSave())) {
        setDeleting(false)
        setDeleteOpen(false)
        return
      }
      if (book) await deleteBook(book.id)
      else await deleteDocument(documentId)
      router.push('/library')
    } catch (cause) {
      setDeleteOpen(false)
      setError(cause instanceof Error ? cause.message : 'حذف سند ناموفق بود.')
      setDeleting(false)
    }
  }, [book, documentId, flushSave, router])

  const filteredSuggestions = useMemo(() => {
    const list = activeCategory
      ? reviewSuggestions.filter((item) => item.categoryKey === activeCategory)
      : reviewSuggestions
    return [...list].sort((a, b) => a.startOffset - b.startOffset)
  }, [activeCategory, reviewSuggestions])

  const readingMinutes =
    metrics.words > 0 ? metrics.readingTimeMinutes : estimateReadingMinutes(wordCount)

  const runEditorCommand = useCallback(
    (command: 'undo' | 'redo' | 'selectAll' | 'cut' | 'copy' | 'paste') => {
      if (!editor) return

      if (command === 'undo') {
        editor.chain().focus().undo().run()
        return
      }

      if (command === 'redo') {
        editor.chain().focus().redo().run()
        return
      }

      if (command === 'selectAll') {
        editor.chain().focus().selectAll().run()
        return
      }

      editor.commands.focus()
      try {
        document.execCommand(command)
      } catch {
        // برخی مرورگرها اجازهٔ چسباندن/برش برنامه‌ای نمی‌دهند.
      }
    },
    [editor],
  )

  const panelProps = {
    tab,
    onTabChange: setTab,
    suggestions: reviewSuggestions,
    filteredSuggestions,
    textMap: previewTextMap,
    categories,
    score,
    goals,
    activeCategory,
    onCategoryChange: setActiveCategory,
    expandedId,
    activeId,
    busyId,
    applyingAll,
    onAcceptAll: book && bookChunk && editor ? () => void handleAcceptAll() : undefined,
    onExpand: (id: string) => {
      setBubbleOpen(false)
      const suggestion = reviewSuggestions.find((item) => item.id === id)
      if (suggestion) scrollToSuggestion(suggestion)
    },
    onActivate: setActiveId,
    onAccept: (suggestion: DocumentSuggestion) => void handleAccept(suggestion),
    onDismiss: (suggestion: DocumentSuggestion) => void handleDismiss(suggestion),
    onException: book && styleGuide ? (suggestion: DocumentSuggestion) => void handleException(suggestion) : undefined,
    exceptionTermFor: book && styleGuide && previewTextMap
      ? (suggestion: DocumentSuggestion) => protectedTermForSuggestion(previewTextMap.text, suggestion)
      : undefined,
    onApplyRewrite: applyRewrite,
    documentId,
  }

  const renderPanel = (className?: string): ReactNode => (
    <SuggestionPanel {...panelProps} className={className} />
  )

  return (
    <div className="flex h-[100dvh] overflow-hidden bg-q-surface">
      <div className="flex min-w-0 flex-1 flex-col">
        <EditorTopbar
          title={title}
          onTitleChange={handleTitleChange}
          onTitleCommit={() => void commitTitle()}
          saveState={saveState}
          score={score}
          analyzing={analyzing}
          categories={categories}
          onOpenDrawer={() => setDrawerOpen(true)}
          onOpenGoals={() => setGoalsOpen(true)}
          onOpenPanel={() => setPanelOpen((value) => !value)}
          panelOpen={panelOpen}
          onTogglePreview={() => setPrintOpen((value) => !value)}
          previewOpen={printOpen}
        />

        {renderNavigation?.(flushSave)}
        {book && <div className="q-no-print flex flex-wrap items-center gap-2 border-b border-q-line px-4 py-2 text-xs">
          <button type="button" className="rounded border border-q-line px-2 py-1" disabled={!styleGuide} onClick={() => setStyleGuideOpen(true)}>شیوه‌نامهٔ این کتاب</button>
          <button type="button" className="rounded border border-q-line px-2 py-1" disabled={!editor || recoveryDrafts.length > 0 || Boolean(saveConflict)} onClick={() => {
            void flushSave().then((saved) => {
              if (!saved || !editor) return
              editor.setEditable(false, false)
              if (editor.getHTML() !== contentRef.current) {
                editor.setEditable(true, false)
                setError('متن هنگام بازکردن پیش‌نویس‌ها تغییر کرد؛ ابتدا آن را ذخیره کنید و دوباره تلاش کنید.')
                return
              }
              const drafts = listRecoveryDrafts(documentId)
              if (drafts.length === 0) {
                editor.setEditable(true, false)
                setError('پیش‌نویسی برای این بخش پیدا نشد یا فضای ذخیره‌سازی مرورگر در دسترس نیست.')
                return
              }
              setDraftDeletionNotice('')
              setRecoveryDrafts(drafts)
              setSelectedDraftKey(drafts[0]!.key)
            })
          }}>مدیریت پیش‌نویس‌ها</button>
          {!styleGuide && !styleGuideError && <span role="status">در حال دریافت شیوه‌نامه؛ پیشنهادها موقتاً نمایش داده نمی‌شوند.</span>}
          {styleGuideError && <><span role="alert">شیوه‌نامه دریافت نشد؛ پیشنهادها تا دریافت تنظیمات متوقف‌اند.</span><button type="button" className="underline" onClick={() => setStyleGuideRetry((value) => value + 1)}>تلاش دوباره</button></>}
        </div>}

        {localBackupFailed && <p role="status" className="q-no-print px-4 py-2 text-xs text-q-correctness">ذخیرهٔ پشتیبان در مرورگر در دسترس نیست. به وضعیت ذخیره در سرور توجه کنید.</p>}
        {book && lexiconUnavailable && <p role="status" className="q-no-print px-4 py-2 text-xs text-q-correctness">واژه‌نامهٔ فارسی بارگذاری نشد؛ برخی پیشنهادهای نیم‌فاصله و واژه‌های مرکب در دسترس نیستند. اتصال را بررسی و صفحه را دوباره باز کنید.</p>}
        {saveConflict && (
          <section className="q-no-print space-y-2 border-b border-q-line px-4 py-3 text-xs" aria-label="حل تعارض ذخیره">
            <p role="alert">{saveConflict.source === 'restore' ? 'بازگردانی نسخه انجام نشد؛ بخش در جای دیگری تغییر کرده است.' : 'ذخیره متوقف شده است؛ متن این زبانه با نسخهٔ سرور تعارض دارد.'} متن این زبانه را پیش از انتخاب با نسخهٔ سرور مقایسه کنید.</p>
            {saveConflict.source === 'restore' && <p>متن محلی زیر، متن فعلی این زبانه است، نه نسخهٔ تاریخی انتخاب‌شده. برای بازگرداندن نسخهٔ تاریخی، پس از رفع تعارض دوباره تاریخچه را باز کنید.</p>}
            <button type="button" className="rounded border border-q-line px-2 py-2" disabled={loadingConflict} onClick={() => {
              setLoadingConflict(true)
              void getDocument(documentId).then((server) => {
                setSaveConflict((current) => current ? { ...current, server } : current)
                setError(null)
              }).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'دریافت نسخهٔ سرور ناموفق بود.')).finally(() => setLoadingConflict(false))
            }}>{loadingConflict ? 'در حال دریافت…' : 'دریافت دوبارهٔ نسخهٔ سرور'}</button>
            {saveConflict.server && (
              <>
                <div className="grid gap-2 md:grid-cols-2">
                  <label>نسخهٔ سرور<textarea readOnly className="mt-1 h-32 w-full rounded border border-q-line bg-q-surface p-2" value={saveConflict.server.plainText} /></label>
                  <label>متن محلی این زبانه<textarea readOnly className="mt-1 h-32 w-full rounded border border-q-line bg-q-surface p-2" value={recoveryTextPreview(saveConflict.local)} /></label>
                </div>
                <p>انتخاب متن محلی، در صورت ذخیرهٔ موفق، تمام متن بخش را جایگزین نسخهٔ نمایش‌داده‌شدهٔ سرور می‌کند؛ ادغام خودکار انجام نمی‌شود. اگر سرور دوباره تغییر کند، ذخیره رد خواهد شد.</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="rounded border border-q-line px-2 py-2" onClick={() => {
                    const server = saveConflict.server
                    if (!editor || !server) return
                    const local = editor.getHTML()
                    if (!writeRecoveryDraft(documentId, { base: server.content, html: local }, draftOwner)) {
                      setLocalBackupFailed(true)
                      return
                    }
                    contentRef.current = server.content
                    revisionRef.current = server.contentRevision
                    conflictGate.current.resolve()
                    setSaveConflict(null)
                    setError(null)
                    editor.setEditable(true, false)
                    void persistContent(local)
                  }}>جایگزینی نسخهٔ سرور با متن محلی</button>
                  <button type="button" className="rounded border border-q-line px-2 py-2" onClick={() => {
                    const server = saveConflict.server
                    if (!editor || !server) return
                    // Archive under a different owner so subsequent typing cannot
                    // overwrite the local text the user chose to keep.
                    const archiveOwner = `archive-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`
                    if (!writeRecoveryDraft(documentId, { base: contentRef.current, html: editor.getHTML() }, archiveOwner)) {
                      setLocalBackupFailed(true)
                      return
                    }
                    contentRef.current = server.content
                    revisionRef.current = server.contentRevision
                    editor.commands.setContent(restoreEditorLineBreaks(server.content), { emitUpdate: false })
                    setPreviewHtml(editor.getHTML())
                    setWordCount(server.wordCount)
                    conflictGate.current.resolve()
                    setSaveConflict(null)
                    setError(null)
                    setSaveState('saved')
                    editor.setEditable(true, false)
                  }}>ادامه با نسخهٔ سرور و نگه‌داشتن پشتیبان محلی</button>
                </div>
              </>
            )}
          </section>
        )}
        {recoveryDrafts.length > 0 && (() => {
          const draft = recoveryDrafts.find((item) => item.key === selectedDraftKey) ?? recoveryDrafts[0]!
          const preview = recoveryTextPreview(draft.html)
          return (
            <div className="q-no-print space-y-2 border-b border-q-line px-4 py-3 text-xs">
              <p role="status">پیش‌نویس محلی پیدا شد. پیش از انتخاب، آن را با نسخهٔ سرور مقایسه کنید. انتخاب پیش‌نویس می‌تواند پس از ذخیره جایگزین نسخهٔ سرور شود.</p>
              <label className="block">پیش‌نویس
                <select aria-label="انتخاب پیش‌نویس" className="ms-2 rounded border border-q-line bg-q-surface p-2" value={draft.key} onChange={(event) => setSelectedDraftKey(event.target.value)}>
                  {recoveryDrafts.map((item, index) => <option key={item.key} value={item.key}>پیش‌نویس {index + 1}{item.updatedAt ? ` — ${new Date(item.updatedAt).toLocaleString('fa-IR')}` : ' — نسخهٔ قدیمی'}</option>)}
                </select>
              </label>
              <div className="grid gap-2 md:grid-cols-2">
                <label>آخرین متن تأییدشدهٔ سرور<textarea readOnly className="mt-1 h-32 w-full rounded border border-q-line bg-q-surface p-2" value={recoveryTextPreview(contentRef.current)} /></label>
                <label>پیش‌نویس محلی<textarea readOnly className="mt-1 h-32 w-full rounded border border-q-line bg-q-surface p-2" value={preview} /></label>
              </div>
              <p>{draft.base === contentRef.current ? 'متن مبنای پیش‌نویس با آخرین متن سرور یکسان است؛ ممکن است در فاصلهٔ میان آن‌ها تغییراتی رخ داده باشد.' : 'متن مبنای پیش‌نویس با آخرین متن سرور متفاوت است.'}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="rounded border border-q-line px-2 py-2" onClick={() => {
                  if (!editor || !writeRecoveryDraft(documentId, { base: contentRef.current, html: draft.html }, draftOwner)) {
                    setLocalBackupFailed(true)
                    return
                  }
                  setRecoveryDrafts([])
                  editor.setEditable(true, false)
                  editor.commands.setContent(restoreEditorLineBreaks(draft.html))
                }}>استفاده از پیش‌نویس انتخاب‌شده</button>
                <button type="button" className="rounded border border-q-line px-2 py-2" onClick={() => {
                  editor?.setEditable(true, false)
                  setRecoveryDrafts([])
                }}>ادامه با نسخهٔ سرور</button>
                <button type="button" className="rounded border border-q-line px-2 py-2" onClick={() => {
                  if (!window.confirm('فقط پیش‌نویس انتخاب‌شده برای همیشه از این مرورگر حذف می‌شود. پیش از حذف، همهٔ زبانه‌های دیگر این بخش را ببندید و مطمئن شوید به این متن نیاز ندارید. حذف شود؟')) return
                  const result = deleteRecoveryDraft(documentId, draft)
                  if (result === 'error') {
                    setDraftDeletionNotice('حذف انجام نشد؛ دسترسی به فضای ذخیره‌سازی مرورگر ممکن نیست.')
                    return
                  }
                  const remaining = listRecoveryDrafts(documentId)
                  setRecoveryDrafts(remaining)
                  setSelectedDraftKey(remaining.find((item) => item.key === draft.key)?.key ?? remaining[0]?.key ?? '')
                  if (result === 'changed') {
                    setDraftDeletionNotice('پیش‌نویس پس از نمایش تغییر کرده یا دیگر وجود ندارد؛ چیزی حذف نشد. فهرست تازه را بررسی کنید.')
                  } else {
                    setDraftDeletionNotice('پیش‌نویس انتخاب‌شده حذف شد؛ پیش‌نویس‌های دیگر حذف نشدند.')
                  }
                  if (remaining.length === 0) editor?.setEditable(true, false)
                }}>حذف پیش‌نویس انتخاب‌شده</button>
              </div>
              {draftDeletionNotice && <p role="status">{draftDeletionNotice}</p>}
              <p>پیش‌نویس‌های دیگر حذف نمی‌شوند و ممکن است متعلق به زبانه‌ای باز باشند. برای حذف امن‌تر، ابتدا سایر زبانه‌های این بخش را ببندید؛ حذف قابل بازگشت نیست.</p>
            </div>
          )
        })()}

        {(creationError || bookUpload.error || error) && (
          <div className="q-no-print border-b border-q-line px-3 py-2">
            <ErrorBanner
              message={creationError || bookUpload.error || error || ''}
              onClose={() => {
                clearCreationError()
                bookUpload.clearError()
                setError(null)
              }}
            />
          </div>
        )}

        <main
          ref={mainScrollRef}
          onScroll={(event) => {
            const element = event.currentTarget
            const max = element.scrollHeight - element.clientHeight
            scrollRatioRef.current = max > 0 ? Math.min(1, Math.max(0, element.scrollTop / max)) : 0
            queuePositionSave()
          }}
          className="q-print-area q-scroll min-h-0 flex-1 overflow-y-auto bg-q-canvas"
        >
          <div className="mx-auto w-full max-w-4xl px-3 pb-10 pt-4 sm:px-6 sm:pt-7">
            <div className="q-no-print mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-q-line bg-q-surface p-1" role="group" aria-label="نمای ویرایشگر">
                {([{ label: 'ویرایش متن', layout: false }, { label: 'صفحه‌آرایی', layout: true }]).map((item) => (
                  <button key={item.label} type="button" aria-pressed={layoutView === item.layout}
                    onClick={() => setLayoutView(item.layout)}
                    className={`min-h-10 rounded-md px-3 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-q-brand ${layoutView === item.layout ? 'bg-q-brand-soft text-q-brand-ink' : 'text-q-soft hover:bg-q-hover'}`}>
                    {item.label}
                  </button>
                ))}
              </div>
              {layoutView && (
                <select aria-label="قالب صفحه‌آرایی" value={printSettings.publisherTemplateId ?? ''}
                  onChange={(event) => {
                    const template = BUILTIN_TEMPLATES.find((item) => item.id === event.target.value)
                    if (template) setPrintSettings(templateToPrintSettings(template))
                  }} className="min-h-11 max-w-full rounded-lg border border-q-line bg-q-surface px-2 text-xs text-q-ink">
                  {!printSettings.publisherTemplateId && <option value="">تنظیمات سفارشی</option>}
                  {BUILTIN_TEMPLATES.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
                </select>
              )}
            </div>
            <div className={layoutView ? 'q-paper q-editor-sheet mx-auto border border-q-line shadow-q-sm' : 'q-paper overflow-hidden rounded-2xl border border-q-line shadow-q-sm'}
              style={layoutView ? {
                ...flowStyle(printSettings),
                width: printSettings.page.widthMm * MM_TO_PX,
                maxWidth: '100%',
                minHeight: printSettings.page.heightMm * MM_TO_PX,
                paddingBlock: `${printSettings.page.marginTopMm * MM_TO_PX}px ${printSettings.page.marginBottomMm * MM_TO_PX}px`,
                paddingInline: `min(${printSettings.page.marginInnerMm * MM_TO_PX}px, 18%) min(${printSettings.page.marginOuterMm * MM_TO_PX}px, 18%)`,
              } : undefined}>
              <div className={layoutView ? 'q-editor q-editor-layout' : 'q-editor px-4 py-5 sm:px-8 sm:py-8 xl:px-12'} data-size={fontSize}>
                <EditorContent editor={editor} />
                {bubbleOpen && bubbleSuggestion && (
                  <SuggestionBubble
                    suggestion={bubbleSuggestion}
                    open={bubbleOpen}
                    anchorRef={bubbleAnchorRef}
                    onClose={() => setBubbleOpen(false)}
                    onAccept={() => {
                      if (bubbleSuggestion) {
                        void handleAccept(bubbleSuggestion)
                        setBubbleOpen(false)
                      }
                    }}
                    onDismiss={() => {
                      if (bubbleSuggestion) {
                        void handleDismiss(bubbleSuggestion)
                        setBubbleOpen(false)
                      }
                    }}
                    busy={busyId === bubbleSuggestion.id}
                  />
                )}
                {suggestionPopupOpen && suggestionPopupSuggestion && (
                  <div className="fixed z-[100] pointer-events-none" style={{ top: 0, left: 0 }}>
                    <div className="pointer-events-auto z-[61] flex w-[300px] flex-col rounded-xl border shadow-q-md ring-1 ring-q-brand/20 bg-q-surface animate-in fade-in zoom-in duration-200" style={{ top: 0, left: 0 }}>
                      <div className="flex items-center gap-2 rounded-t-xl px-3 py-2 border-b border-q-line/50 bg-q-surface/50">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ background: 'var(--q-correctness)', color: 'var(--q-surface-ink)' }}>
                          <span className="size-3.5" />
                        </span>
                        <span className="min-w-0 flex-1 text-[11.5px] font-semibold leading-5 text-q-ink truncate">
                          {suggestionPopupSuggestion.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSuggestionPopupOpen(false)}
                          className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-q-soft hover:bg-q-hover hover:text-q-ink transition"
                          aria-label="بستن"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                      <div className="p-3 space-y-3">
                        <div className="rounded-lg border border-q-line bg-q-hover p-2">
                          <dt className="flex items-center gap-1 text-[10px] font-medium text-q-soft">متن فعلی</dt>
                          <dd dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-q-ink">{suggestionPopupSuggestion.originalText || 'نوشتن این بخش'}</dd>
                        </div>
                        <div className="rounded-lg border border-q-brand/30 bg-q-brand-soft/40 p-2">
                          <dt className="flex items-center gap-1 text-[10px] font-medium text-q-soft">نسخه پیشنهادی</dt>
                          <dd dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-sm font-semibold leading-6 text-q-ink">{suggestionPopupSuggestion.suggestedText || 'حذف این بخش'}</dd>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={false}
                            onClick={() => {
                              handleAccept(suggestionPopupSuggestion)
                              setSuggestionPopupOpen(false)
                            }}
                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-q-ink px-3 text-xs font-semibold text-q-surface hover:opacity-90 disabled:opacity-60 transition"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h6a2 2 0 002-2zm-3 1H5a2 2 0 00-2 2v3a2 2 0 002 2h7a2 2 0 002-2v-3zM5 5a2 2 0 00-2 2h3m2 4H5a2 2 0 00-2 2v3a2 2 0 002 2h7a2 2 0 002-2v-3z" />
                            </svg>
                            اعمال پیشنهاد
                          </button>
                          <button
                            type="button"
                            disabled={false}
                            onClick={() => setSuggestionPopupOpen(false)}
                            className="min-h-10 flex-1 rounded-lg border border-q-line px-3 text-xs font-semibold text-q-ink hover:bg-q-hover disabled:opacity-60 transition"
                          >
                            حفظ متن فعلی
                          </button>
                        </div>
                        {suggestionPopupSuggestion.explanation?.trim() && (
                          <div className="mt-2 pt-2 border-t border-q-line/50 text-q-soft">
                            <p className="text-[10px] font-semibold mb-1">چرا این تغییر؟</p>
                            <p className="text-[10.5px] leading-5">{suggestionPopupSuggestion.explanation}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>

        <EditorToolbar editor={editor} words={wordCount} readingMinutes={readingMinutes} />
      </div>

      {!printOpen && renderPanel('hidden w-[362px] shrink-0 border-s border-q-line lg:flex')}

      {printOpen && (
        <div className="fixed inset-0 z-[70] xl:static xl:inset-auto xl:z-auto xl:w-[clamp(640px,52vw,1000px)] xl:shrink-0 xl:border-s xl:border-q-line">
          <div className="h-full w-full bg-q-surface shadow-2xl xl:shadow-none">
            <PrintPreviewPanel
              html={previewHtml}
              title={title}
              settings={printSettings}
              setSettings={setPrintSettings}
              publisherDefaults={publisherDefaults}
              onClose={() => setPrintOpen(false)}
            />
          </div>
        </div>
      )}

      {exceptionNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 start-4 z-[80] w-[min(92vw,24rem)] rounded-xl border border-q-line bg-q-surface p-3 shadow-lg lg:bottom-20 lg:start-5"
        >
          <p className="text-xs font-semibold leading-6 text-q-ink">
            «{exceptionNotice.term}» در استثناهای این کتاب ثبت شد.
          </p>
          <p className="mt-0.5 text-[11px] leading-5 text-q-soft">
            از این پس برای همین عبارت در این کتاب پیشنهادی نشان داده نمی‌شود.
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={undoingException}
              onClick={() => void undoException()}
              className="min-h-9 flex-1 rounded-lg border border-q-line px-2 text-[11px] font-semibold text-q-ink hover:bg-q-hover disabled:opacity-60"
            >
              {undoingException ? 'در حال واگردانی…' : 'واگردانی'}
            </button>
            <button
              type="button"
              onClick={() => setExceptionNotice(null)}
              className="min-h-9 flex-1 rounded-lg px-2 text-[11px] font-medium text-q-soft hover:bg-q-hover"
            >
              بستن
            </button>
          </div>
        </div>
      )}

      {panelOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setPanelOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 end-0 w-full max-w-[390px] shadow-2xl">
            {renderPanel('h-full')}
          </div>
        </div>
      )}

      <EditorDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        documentId={documentId}
        title={title}
        book={Boolean(book)}
        onCreate={() => void createDocumentAndOpen()}
        creating={creating}
        uploading={book ? bookUpload.uploading : uploading}
        onUpload={(file) => {
          void (async () => {
            if (!(await flushSave())) return
            if (book) await bookUpload.uploadAndOpen(file)
            else await uploadAndOpen(file)
          })()
        }}
        onDownload={() => void handleDownload()}
        onPrint={() => window.print()}
        onOpenVersions={() => void flushSave().then((saved) => {
          if (!saved) return
          if (book && editor) {
            editor.setEditable(false, false)
            if (editor.getHTML() !== contentRef.current) {
              editor.setEditable(true, false)
              setError('متن در زمان بازکردن تاریخچه تغییر کرد. ابتدا تغییرها را ذخیره کنید و دوباره تلاش کنید.')
              return
            }
          }
          setVersionsOpen(true)
        })}
        onDelete={() => setDeleteOpen(true)}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        onUndo={() => runEditorCommand('undo')}
        onRedo={() => runEditorCommand('redo')}
        onSelectAll={() => runEditorCommand('selectAll')}
        onCut={() => runEditorCommand('cut')}
        onCopy={() => runEditorCommand('copy')}
        onPaste={() => runEditorCommand('paste')}
      />

      <GoalsDialog
        open={goalsOpen}
        goals={goals}
        documentId={documentId}
        busy={goalsBusy}
        onClose={() => setGoalsOpen(false)}
        onSave={(next) => void saveGoals(next)}
      />

      {book && styleGuide && <BookStyleGuideDialog open={styleGuideOpen} bookId={book.id} initial={styleGuide} onClose={() => setStyleGuideOpen(false)} onSaved={setStyleGuide} />}

      <VersionsDialog
        open={versionsOpen}
        documentId={documentId}
        onRestore={onRestore}
        getExpectedContent={book ? () => contentRef.current : undefined}
        getExpectedRevision={book ? () => revisionRef.current : undefined}
        canRestore={book ? () => Boolean(editor && editor.getHTML() === contentRef.current && !conflictGate.current.isBlocked()) : undefined}
        onContentConflict={book ? () => handleContentConflict(contentRef.current, 'restore') : undefined}
        onClose={() => {
          setVersionsOpen(false)
          if (book && !conflictGate.current.isBlocked()) editor?.setEditable(true, false)
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={book ? 'انتقال کتاب به سطل زباله' : 'انتقال سند به سطل زباله'}
        description={`«${book?.title ?? title}» به سطل زباله منتقل می‌شود و می‌توانید آن را بازیابی کنید.`}
        confirmLabel="انتقال به سطل زباله"
        busy={deleting}
        onConfirm={() => void handleDelete()}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  )
}
