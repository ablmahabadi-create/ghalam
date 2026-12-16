'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { BookOpen, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { DocumentEditor } from '@/components/editor/document-editor'
import { EmptyState } from '@/components/docs/empty-state'
import { qBtn } from '@/components/docs/ui'
import { isBookProcessing, BOOK_STATUS_LABEL } from '@/features/books/status'
import { getBookChunks, getBookStatus, openBookChunkEditor, updateBookProgress } from '@/lib/api/books'
import { ApiError } from '@/lib/api/client'
import { getDocument } from '@/lib/api/documents'
import { faNumber } from '@/lib/documents/format'
import type { BookChunk, BookStatus } from '@/types/book'
import type { DocumentDetail } from '@/types/document'

export default function EditorPage() {
  const { id } = useParams<{ id: string }>()
  return <EditorWorkspace key={id} id={id} />
}

function EditorWorkspace({ id }: { id: string }) {
  const [book, setBook] = useState<BookStatus | null>(null)
  const [chunks, setChunks] = useState<BookChunk[]>([])
  const [chunkIndex, setChunkIndex] = useState(0)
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
          if (!(cause instanceof ApiError) || cause.status !== 404) throw cause
          const legacy = await getDocument(id)
          if (!cancelled) setDraft(legacy)
          return
        }

        if (cancelled) return
        setBook(status)
        if (isBookProcessing(status.status)) {
          timer = setTimeout(() => void open(), 2000)
          return
        }
        if (status.status !== 'Ready') return

        const list = await getBookChunks(id)
        const chapterIndex = status.lastOpenedChapterId
          ? list.findIndex((chunk) => chunk.chapterId === status.lastOpenedChapterId)
          : -1
        const first = chapterIndex >= 0 ? chapterIndex : list.findIndex((chunk) => chunk.chunkIndex === status.lastEditedChunkIndex)
        const index = Math.max(0, first)
        const selected = list[index]
        if (!selected) throw new Error('این کتاب بخشی برای ویرایش ندارد.')
        if (cancelled) return

        const initial = await openBookChunkEditor(status.id, selected.id)
        if (cancelled) return
        setChunks(list)
        setChunkIndex(index)
        setDraft(initial)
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

  async function selectChunk(index: number, save: () => Promise<boolean>) {
    const selected = chunks[index]
    if (!book || !selected || index === chunkIndex || switching || markingReview) return
    setSwitching(true)
    setError(null)
    try {
      if (!(await save())) return
      const next = await openBookChunkEditor(book.id, selected.id)
      await updateBookProgress(book.id, selected.chunkIndex)
      setChunkIndex(index)
      setDraft(next)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازکردن بخش ناموفق بود.')
    } finally {
      setSwitching(false)
    }
  }

  async function markReview(save: () => Promise<boolean>) {
    const current = chunks[chunkIndex]
    if (!book || !current || switching || markingReview) return
    setMarkingReview(true)
    setError(null)
    try {
      if (!(await save())) return
      const isReviewed = !current.isReviewed
      await updateBookProgress(book.id, current.chunkIndex, isReviewed)
      setChunks((items) => items.map((item) => item.id === current.id ? { ...item, isReviewed } : item))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ثبت وضعیت بازبینی ناموفق بود.')
    } finally {
      setMarkingReview(false)
    }
  }

  const reviewedCount = chunks.filter((chunk) => chunk.isReviewed).length
  const reviewPercent = chunks.length ? Math.floor(reviewedCount * 100 / chunks.length) : 0

  if (draft) {
    return (
      <DocumentEditor
        key={`${draft.id}:${revision}`}
        initial={draft}
        book={book ?? undefined}
        bookChunk={chunks[chunkIndex]}
        resumePosition={book && book.lastEditedChunkIndex === chunks[chunkIndex]?.chunkIndex
          ? { cursorOffset: book.editorCursorOffset ?? 0, scrollRatio: book.editorScrollRatio ?? 0 }
          : undefined}
        onBookChunkChange={(updated) => setChunks((items) => items.map((item) => item.id === updated.id ? updated : item))}
        onRestore={(restored) => {
          setDraft(restored)
          setRevision((value) => value + 1)
        }}
        renderNavigation={book ? (save) => (
          <nav aria-label="پیمایش بخش‌های کتاب" aria-busy={switching} dir="rtl" className="q-no-print shrink-0 border-b border-q-line bg-q-surface px-3 py-2 sm:px-6">
            <div className="mx-auto flex max-w-4xl items-center gap-2 sm:gap-3">
              <div className="flex shrink-0 items-center divide-x divide-x-reverse divide-q-line overflow-hidden rounded-lg border border-q-line bg-q-hover">
                <button type="button" aria-label="بخش قبلی" title="بخش قبلی"
                  className="inline-flex size-11 items-center justify-center text-q-ink hover:bg-q-surface focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-q-brand disabled:opacity-35"
                  disabled={switching || chunkIndex === 0} onClick={() => void selectChunk(chunkIndex - 1, save)}>
                  <ChevronRight aria-hidden="true" className="size-5" />
                </button>
                <button type="button" aria-label="بخش بعدی" title="بخش بعدی"
                  className="inline-flex size-11 items-center justify-center text-q-ink hover:bg-q-surface focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-q-brand disabled:opacity-35"
                  disabled={switching || chunkIndex >= chunks.length - 1} onClick={() => void selectChunk(chunkIndex + 1, save)}>
                  <ChevronLeft aria-hidden="true" className="size-5" />
                </button>
              </div>
              <div className="min-w-0 max-w-72 flex-1">
                <select
                  aria-label="رفتن به بخش"
                  className="h-11 w-full truncate rounded-lg border border-q-line bg-q-surface px-2 text-xs font-medium text-q-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-q-brand sm:px-3 sm:text-sm"
                  value={chunkIndex}
                  disabled={switching}
                  onChange={(event) => void selectChunk(Number(event.target.value), save)}
                >
                  {chunks.map((chunk, index) => (
                    <option key={chunk.id} value={index}>
                      {chunk.isReviewed ? '✓ ' : ''}بخش {faNumber(index + 1)} از {faNumber(chunks.length)} · {chunk.chapterTitle || 'بدون عنوان'}
                    </option>
                  ))}
                </select>
              </div>
              <span role="status" className="flex size-5 shrink-0 items-center justify-center">
                {switching && <Loader2 className="size-4 animate-spin text-q-brand motion-reduce:animate-none" aria-label="در حال بازکردن بخش" />}
              </span>
            </div>
            <div className="mx-auto mt-2 flex max-w-4xl flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-xs text-q-soft">
                <label htmlFor="book-review-progress">بازبینی کتاب: {faNumber(reviewPercent)}٪ ({faNumber(reviewedCount)} از {faNumber(chunks.length)} بخش)</label>
                <progress id="book-review-progress" value={reviewedCount} max={chunks.length || 1} className="h-2 w-20 accent-q-brand sm:w-28" />
              </div>
              <button type="button" disabled={switching || markingReview} aria-pressed={Boolean(chunks[chunkIndex]?.isReviewed)}
                className="min-h-10 rounded-lg border border-q-line bg-q-hover px-3 text-xs font-semibold text-q-ink disabled:opacity-50"
                onClick={() => void markReview(save)}>
                {markingReview ? 'در حال ثبت…' : chunks[chunkIndex]?.isReviewed ? 'بازبینی کامل شد ✓' : 'اتمام بازبینی این بخش'}
              </button>
            </div>
            {error && <p role="alert" className="mt-2 text-xs text-q-correctness">{error}</p>}
          </nav>
        ) : undefined}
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
