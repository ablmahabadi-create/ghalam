'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, FileUp, Loader2, SearchX } from 'lucide-react'
import { DocsHeader, SearchBox } from '@/components/docs/docs-header'
import { BookCard } from '@/features/books/book-card'
import { ResumeCard } from '@/features/books/resume-card'
import { CardSkeleton, EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { ConfirmDialog, qBtn } from '@/components/docs/ui'
import { FilePickOverlay } from '@/components/docs/file-pick-button'
import { pickFile, useBookUpload } from '@/features/books/use-book-upload'
import { isBookProcessing } from '@/features/books/status'
import { deleteBook, downloadBookExport, getResumePoint, listBooks } from '@/lib/api/books'
import { faNumber } from '@/lib/documents/format'
import type { BookDocumentSummary, EditorResumePoint } from '@/types/book'

interface BookGroup {
  label: string
  items: BookDocumentSummary[]
}

function dayKey(value: string): number {
  const date = new Date(value)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

/** گروه‌بندی کتاب‌ها: امروز، دیروز، هفت روز گذشته، پیش‌تر. */
function groupBooks(books: BookDocumentSummary[]): BookGroup[] {
  const today = dayKey(new Date().toISOString())
  const day = 86_400_000

  const buckets: BookGroup[] = [
    { label: 'امروز', items: [] },
    { label: 'دیروز', items: [] },
    { label: 'هفت روز گذشته', items: [] },
    { label: 'پیش‌تر', items: [] },
  ]

  for (const book of books) {
    const stamp = dayKey(book.createdAtUtc)
    const diff = Math.round((today - stamp) / day)

    if (diff <= 0) buckets[0]?.items.push(book)
    else if (diff === 1) buckets[1]?.items.push(book)
    else if (diff <= 7) buckets[2]?.items.push(book)
    else buckets[3]?.items.push(book)
  }

  return buckets.filter((bucket) => bucket.items.length > 0)
}

export default function BooksPage() {
  const router = useRouter()
  const { uploading, uploadAndOpen, error: uploadError, clearError } = useBookUpload()

  const [books, setBooks] = useState<BookDocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<BookDocumentSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState<string | null>(null)
  const [resume, setResume] = useState<EditorResumePoint | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    try {
      setBooks(await listBooks())
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت کتاب‌ها ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    let cancelled = false
    void getResumePoint()
      .then((point) => { if (!cancelled) setResume(point) })
      .catch(() => { if (!cancelled) setResume(null) })
    return () => { cancelled = true }
  }, [])

  // اگر کتابی در حال پردازش باشد، فهرست هر چند ثانیه تازه می‌شود.
  const hasProcessingBook = useMemo(
    () => books.some((book) => isBookProcessing(book.status)),
    [books],
  )

  useEffect(() => {
    if (!hasProcessingBook) return
    const timer = setTimeout(async () => {
      try {
        setBooks(await listBooks())
      } catch {
        // خطای موقت در تازه‌سازی خودکار نادیده گرفته می‌شود.
      }
    }, 3000)
    return () => clearTimeout(timer)
  }, [hasProcessingBook, books])

  async function handleDownload(book: BookDocumentSummary): Promise<void> {
    setDownloading(book.id)
    try {
      await downloadBookExport(book.id, book.title)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دانلود کتاب ناموفق بود.')
    } finally {
      setDownloading(null)
    }
  }

  async function handleDelete(): Promise<void> {
    if (!pendingDelete) return
    setBusy(true)
    try {
      await deleteBook(pendingDelete.id)
      setBooks((items) => items.filter((item) => item.id !== pendingDelete.id))
      setResume((current) => (current?.bookId === pendingDelete.id ? null : current))
      setPendingDelete(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حذف کتاب ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  const pickUploadFile = (file: File) => {
    void uploadAndOpen(file)
  }

  const isSearching = query.length > 0
  const filtered = useMemo(() => {
    const value = query.toLowerCase()
    return value.length === 0
      ? books
      : books.filter((book) => book.title.toLowerCase().includes(value))
  }, [books, query])
  const groups = useMemo(() => groupBooks(filtered), [filtered])

  return (
    <>
      <DocsHeader
        title="کتاب‌ها"
        subtitle={
          loading ? 'در حال بارگذاری…' : `${faNumber(books.length)} کتاب بارگذاری‌شده`
        }
        actions={
          <>
          <span className="relative inline-flex">
            <button type="button" className={qBtn.primary} disabled={uploading} onClick={() => pickFile('.docx', pickUploadFile)}>
              {uploading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <FileUp className="size-4" />
              )}
              بارگذاری کتاب
            </button>
            {!uploading && <FilePickOverlay accept=".docx" onPick={pickUploadFile} />}
          </span>
          </>
        }
        end={<SearchBox value={search} onChange={setSearch} placeholder="جستجو در کتاب‌ها" />}
      />

      <main className="px-4 pb-20 pt-6 sm:px-6 lg:px-9 lg:pb-16">
        {uploadError && <ErrorBanner message={uploadError} onClose={clearError} />}
        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        )}

        {!loading && !isSearching && resume && <ResumeCard point={resume} />}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 6 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          isSearching ? (
            <EmptyState
              icon={SearchX}
              title="کتابی پیدا نشد"
              description={`هیچ کتابی با عبارت «${query}» مطابقت نداشت.`}
              action={
                <button type="button" className={qBtn.outline} onClick={() => setSearch('')}>
                  پاک‌کردن جستجو
                </button>
              }
            />
          ) : (
            <EmptyState
              icon={BookOpen}
              title="هنوز کتابی بارگذاری نکرده‌اید"
              description="فایل Word کتاب خود را بارگذاری کنید تا بخش‌بندی شود و در ویرایشگر بررسی‌اش کنید."
              action={
                <span className="relative inline-flex">
                  <button type="button" className={qBtn.primary} disabled={uploading} onClick={() => pickFile('.docx', pickUploadFile)}>
                    {uploading ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <FileUp className="size-4" />
                    )}
                    بارگذاری کتاب
                  </button>
                  {!uploading && <FilePickOverlay accept=".docx" onPick={pickUploadFile} />}
                </span>
              }
            />
          )
        ) : (
          <div className="space-y-9">
            {groups.map((group) => (
              <section key={group.label}>
                <div className="mb-3 flex items-baseline gap-1.5">
                  <h2 className="text-[12.5px] font-bold text-q-ink">{group.label}</h2>
                  <span className="text-[11.5px] font-medium text-q-faint tabular-nums">
                    {faNumber(group.items.length)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                  {group.items.map((book) => (
                    <div key={book.id} className="relative">
                      <BookCard
                        book={book}
                        onOpen={() => router.push(`/editor/${book.id}`)}
                        onDownload={() => void handleDownload(book)}
                        onDelete={() => setPendingDelete(book)}
                      />
                      {downloading === book.id && (
                        <span className="absolute inset-x-3 bottom-8 rounded bg-q-surface/95 px-1 text-[10px] text-q-soft">
                          در حال آماده‌سازی…
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="انتقال کتاب به سطل زباله"
        description={`کتاب «${pendingDelete?.title ?? ''}» به سطل زباله منتقل می‌شود و بعداً قابل بازیابی است.`}
        confirmLabel="انتقال به سطل زباله"
        busy={busy}
        onConfirm={() => void handleDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </>
  )
}
