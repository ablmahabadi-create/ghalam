'use client'

import { useCallback, useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { DocsHeader } from '@/components/docs/docs-header'
import { BookCard } from '@/features/books/book-card'
import { CardSkeleton, EmptyState, ErrorBanner } from '@/components/docs/empty-state'
import { ConfirmDialog, qBtn } from '@/components/docs/ui'
import { deleteBook, listBooks, restoreBook } from '@/lib/api/books'
import { faNumber } from '@/lib/documents/format'
import type { BookDocumentSummary } from '@/types/book'

export default function TrashPage() {
  const [books, setBooks] = useState<BookDocumentSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<BookDocumentSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [restoringId, setRestoringId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setBooks(await listBooks({ trash: true }))
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت سطل زباله ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleRestore(book: BookDocumentSummary): Promise<void> {
    setRestoringId(book.id)
    try {
      await restoreBook(book.id)
      setBooks((items) => items.filter((item) => item.id !== book.id))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازگردانی کتاب ناموفق بود.')
    } finally {
      setRestoringId(null)
    }
  }

  async function handlePermanentDelete(): Promise<void> {
    if (!pendingDelete) return
    setBusy(true)
    try {
      await deleteBook(pendingDelete.id, true)
      setBooks((items) => items.filter((item) => item.id !== pendingDelete.id))
      setPendingDelete(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حذف دائمی ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DocsHeader
        title="سطل زباله"
        subtitle={loading ? 'در حال بارگذاری…' : `${faNumber(books.length)} کتاب حذف‌شده`}
        actions={
          <button type="button" className={qBtn.outline} onClick={() => void load()} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            بازخوانی
          </button>
        }
      />

      <main className="px-4 pb-20 pt-5 sm:px-6 lg:px-9 lg:pb-16">
        {error && (
          <div className="mb-4">
            <ErrorBanner message={error} onClose={() => setError(null)} />
          </div>
        )}

        <p className="mb-5 max-w-2xl rounded-xl border border-q-line bg-q-canvas px-3.5 py-3 text-[12px] leading-6 text-q-soft">
          کتاب‌های حذف‌شده تا زمانی که به‌صورت دائمی پاک نشوند در این بخش می‌مانند. بازگردانی، کتاب را
          به فهرست کتاب‌های شما برمی‌گرداند.
        </p>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {Array.from({ length: 3 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : books.length === 0 ? (
          <EmptyState
            icon={Trash2}
            title="سطل زباله خالی است"
            description="هر کتابی که به سطل زباله بفرستید، اینجا نگهداری می‌شود و می‌توانید آن را بازگردانید."
            action={
              <Link href="/library" className={qBtn.outline}>
                بازگشت به کتاب‌ها
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
            {books.map((book) => (
              <div key={book.id} className="relative">
                <BookCard
                  book={book}
                  trash
                  onOpen={() => void handleRestore(book)}
                  onRestore={() => void handleRestore(book)}
                  onDelete={() => setPendingDelete(book)}
                />
                {restoringId === book.id && (
                  <span className="absolute bottom-3 start-4 flex items-center gap-1 text-[11px] text-q-soft">
                    <Loader2 className="size-3 animate-spin" />
                    در حال بازگردانی…
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="حذف دائمی کتاب"
        description={`کتاب «${pendingDelete?.title ?? ''}» برای همیشه حذف می‌شود و قابل بازیابی نیست.`}
        confirmLabel="حذف دائمی"
        busy={busy}
        onConfirm={() => void handlePermanentDelete()}
        onClose={() => setPendingDelete(null)}
      />
    </>
  )
}
