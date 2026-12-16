'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BookOpen, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { DocumentEditor } from '@/components/editor/document-editor'
import { EmptyState } from '@/components/docs/empty-state'
import { qBtn } from '@/components/docs/ui'
import { isBookProcessing, BOOK_STATUS_LABEL } from '@/features/books/status'
import { getChapter, getChapters, getBookStatus, updateBookProgress } from '@/lib/api/books'
import { ApiError } from '@/lib/api/client'
import { chapterToChunk, chapterToDocument } from '@/lib/editor/chapter-view'
import { faNumber } from '@/lib/documents/format'
import type { BookStatus, ChapterDetail, ChapterSummary } from '@/types/book'
import type { DocumentDetail } from '@/types/document'

export default function EditorPage() {
  const { id } = useParams<{ id: string }>()
  return <EditorWorkspace key={id} id={id} />
}

function EditorWorkspace({ id }: { id: string }) {
  const [book, setBook] = useState<BookStatus | null>(null)
  const [chapters, setChapters] = useState<ChapterSummary[]>([])
  const [chapterIndex, setChapterIndex] = useState(0)
  const [draft, setDraft] = useState<DocumentDetail | null>(null)
  const [revision, setRevision] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [switching, setSwitching] = useState(false)
  const [markingReview, setMarkingReview] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function open() {
      try {
        let status: BookStatus
        try {
          status = await getBookStatus(id)
        } catch (cause) {
          if (cause instanceof ApiError && cause.status === 404) {
            throw new Error('کتاب موردنظر پیدا نشد؛ ممکن است این پیوند قدیمی یا متعلق به حساب دیگری باشد.')
          }
          throw cause
        }

        if (cancelled) return
        setBook(status)
        if (isBookProcessing(status.status)) {
          timer = setTimeout(() => void open(), 2000)
          return
        }
        if (status.status !== 'Ready') return

        const list = await getChapters(id)
        if (cancelled) return
        if (list.length === 0) throw new Error('این کتاب بخشی برای ویرایش ندارد.')

        const openedIndex = status.lastOpenedChapterId
          ? list.findIndex((chapter) => chapter.id === status.lastOpenedChapterId)
          : -1
        const editedIndex = list.findIndex((chapter) => chapter.index === status.lastEditedChunkIndex)
        const index = openedIndex >= 0 ? openedIndex : Math.max(0, editedIndex)
        const selected = list[index] ?? list[0]!
        const initial = await getChapter(status.id, selected.id)
        if (cancelled) return
        setChapters(list)
        setChapterIndex(index)
        setDraft(chapterToDocument(initial, status.title))
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'بازکردن ویرایشگر ناموفق بود.')
      }
    }

    void open()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [attempt, id])

  async function selectChapter(index: number, save: () => Promise<boolean>) {
    const selected = chapters[index]
    if (!book || !selected || index === chapterIndex || switching || markingReview) return
    setSwitching(true)
    setError(null)
    try {
      if (!(await save())) return
      const next = await getChapter(book.id, selected.id)
      await updateBookProgress(book.id, selected.index)
      setChapterIndex(index)
      setDraft(chapterToDocument(next, book.title))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازکردن فصل ناموفق بود.')
    } finally {
      setSwitching(false)
    }
  }

  async function markReview(save: () => Promise<boolean>) {
    const current = chapters[chapterIndex]
    if (!book || !current || switching || markingReview) return
    setMarkingReview(true)
    setError(null)
    try {
      if (!(await save())) return
      const isReviewed = !current.isReviewed
      await updateBookProgress(book.id, current.index, isReviewed)
      setChapters((items) => items.map((item) => item.id === current.id ? { ...item, isReviewed } : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ثبت وضعیت بازبینی ناموفق بود.')
    } finally {
      setMarkingReview(false)
    }
  }

  function handleRestored(restored: ChapterDetail) {
    if (!book) return
    setChapters((items) => items.map((item) => item.id === restored.chapter.id ? restored.chapter : item))
    setDraft(chapterToDocument(restored, book.title))
    setRevision((value) => value + 1)
  }

  const reviewedCount = chapters.filter((chapter) => chapter.isReviewed).length
  const reviewPercent = chapters.length ? Math.floor(reviewedCount * 100 / chapters.length) : 0
  const currentChapter = chapters[chapterIndex]

  if (draft && book) {
    return (
      <DocumentEditor
        key={`${draft.id}:${revision}`}
        initial={draft}
        book={{ id: book.id, title: book.title }}
        chapterId={draft.id}
        bookChunk={currentChapter ? chapterToChunk(currentChapter) : undefined}
        resumePosition={book.lastEditedChunkIndex === currentChapter?.index
          ? { cursorOffset: book.editorCursorOffset ?? 0, scrollRatio: book.editorScrollRatio ?? 0 }
          : undefined}
        onBookChunkChange={(updated) => setChapters((items) => items.map((item) => item.id === updated.id
          ? { ...item, title: updated.chapterTitle, isReviewed: updated.isReviewed }
          : item))}
        onRestore={handleRestored}
        renderNavigation={(save) => (
          <nav aria-label="پیمایش فصل‌های کتاب" aria-busy={switching} dir="rtl" className="q-no-print shrink-0 border-b border-q-line bg-q-surface px-3 py-2 sm:px-6">
            <div className="mx-auto flex max-w-4xl items-center gap-2 sm:gap-3">
              <div className="flex shrink-0 items-center divide-x divide-x-reverse divide-q-line overflow-hidden rounded-lg border border-q-line bg-q-hover">
                <button type="button" aria-label="فصل قبلی" title="فصل قبلی"
                  className="inline-flex size-11 items-center justify-center text-q-ink hover:bg-q-surface focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-q-brand disabled:opacity-35"
                  disabled={switching || chapterIndex === 0} onClick={() => void selectChapter(chapterIndex - 1, save)}>
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
                <button type="button" aria-label="فصل بعدی" title="فصل بعدی"
                  className="inline-flex size-11 items-center justify-center text-q-ink hover:bg-q-surface focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-q-brand disabled:opacity-35"
                  disabled={switching || chapterIndex >= chapters.length - 1} onClick={() => void selectChapter(chapterIndex + 1, save)}>
                  <ChevronLeft aria-hidden="true" className="size-5" />
                </button>
              </div>
              <div className="min-w-0 max-w-72 flex-1">
                <select
                  aria-label="رفتن به فصل"
                  className="h-11 w-full truncate rounded-lg border border-q-line bg-q-surface px-2 text-xs font-medium text-q-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-q-brand sm:px-3 sm:text-sm"
                  value={chapterIndex}
                  disabled={switching}
                  onChange={(event) => void selectChapter(Number(event.target.value), save)}
                >
                  {chapters.map((chapter, index) => (
                    <option key={chapter.id} value={index}>
                      {chapter.isReviewed ? '✓ ' : ''}فصل {faNumber(index + 1)} از {faNumber(chapters.length)} · {chapter.title || 'بدون عنوان'}
                    </option>
                  ))}
                </select>
              </div>
              <span role="status" className="flex size-5 shrink-0 items-center justify-center">
                {switching && <Loader2 className="size-4 animate-spin text-q-brand motion-reduce:animate-none" aria-label="در حال بازکردن فصل" />}
              </span>
            </div>
            <div className="mx-auto mt-2 flex max-w-4xl flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-xs text-q-soft">
                <label htmlFor="book-review-progress">بازبینی کتاب: {faNumber(reviewPercent)}٪ ({faNumber(reviewedCount)} از {faNumber(chapters.length)} فصل)</label>
                <progress id="book-review-progress" value={reviewedCount} max={chapters.length || 1} className="h-2 w-20 accent-q-brand sm:w-28" />
              </div>
              <button type="button" disabled={switching || markingReview} aria-pressed={Boolean(currentChapter?.isReviewed)}
                className="min-h-10 rounded-lg border border-q-line bg-q-hover px-3 text-xs font-semibold text-q-ink disabled:opacity-50"
                onClick={() => void markReview(save)}>
                {markingReview ? 'در حال ثبت…' : currentChapter?.isReviewed ? 'بازبینی کامل شد ✓' : 'اتمام بازبینی این فصل'}
              </button>
            </div>
            {error && <p role="alert" className="mt-2 text-xs text-q-correctness">{error}</p>}
          </nav>
        )}
      />
    )
  }

  const failed = error ?? (book?.status === 'Failed' ? book.errorMessage || 'پردازش کتاب ناموفق بود.' : null)
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-4">
      <div><Link href="/library" className={qBtn.outline}>بازگشت به کتاب‌ها</Link></div>
      {failed ? (
        <EmptyState icon={BookOpen} title="ویرایشگر باز نشد" description={failed}
          action={<button type="button" className={qBtn.outline} onClick={() => {
            setError(null)
            setBook(null)
            setAttempt((value) => value + 1)
          }}>تلاش دوباره</button>}
        />
      ) : (
        <section role="status" className="rounded-xl border border-q-line bg-q-surface p-5 text-sm text-q-soft">
          <h1 className="mb-2 font-bold text-q-ink">{book?.title ?? 'ویرایشگر قلم آخر'}</h1>
          <p className="flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" />
            {book && isBookProcessing(book.status)
              ? `${BOOK_STATUS_LABEL[book.status]} — ${faNumber(book.progressPercent)}٪`
              : 'در حال بازکردن ویرایشگر…'}
          </p>
        </section>
      )}
    </main>
  )
}
