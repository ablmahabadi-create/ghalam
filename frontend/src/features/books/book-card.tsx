'use client'

import { BookOpen, Download, RotateCcw, Trash2 } from 'lucide-react'
import { KebabMenu, type MenuAction } from '@/components/docs/kebab-menu'
import { faNumber, timeAgo } from '@/lib/documents/format'
import { cn } from '@/lib/utils'
import { BOOK_STATUS_LABEL, BOOK_STATUS_TONE, isBookProcessing } from './status'
import type { BookDocumentSummary } from '@/types/book'

/** کارت کتاب در فهرست اسناد/کتاب‌ها؛ با وضعیت پردازش و درصد چانک‌بندی. */
export function BookCard({
  book,
  trash = false,
  onOpen,
  onDownload,
  onDelete,
  onRestore,
}: {
  book: BookDocumentSummary
  trash?: boolean
  onOpen: () => void
  onDownload?: () => void
  onDelete?: () => void
  onRestore?: () => void
}) {
  const progress =
    book.totalChunks > 0 ? Math.round((book.processedChunks / book.totalChunks) * 100) : 0

  const actions: MenuAction[] = trash
    ? [
        {
          label: 'بازگردانی از سطل زباله',
          icon: <RotateCcw className="size-3.5" />,
          onSelect: () => onRestore?.(),
        },
        {
          label: 'حذف دائمی',
          icon: <Trash2 className="size-3.5" />,
          onSelect: () => onDelete?.(),
          tone: 'danger',
        },
      ]
    : [
        { label: 'بازکردن کتاب', icon: <BookOpen className="size-3.5" />, onSelect: onOpen },
        {
          label: 'دانلود فایل نهایی',
          icon: <Download className="size-3.5" />,
          onSelect: () => onDownload?.(),
          disabled: book.status !== 'Ready',
        },
        {
          label: 'انتقال به سطل زباله',
          icon: <Trash2 className="size-3.5" />,
          onSelect: () => onDelete?.(),
          tone: 'danger',
        },
      ]

  return (
    <article className="group relative flex h-full min-h-[182px] w-full flex-col rounded-xl border border-q-line bg-q-surface p-3.5 transition duration-150 hover:border-[#c6ccd5] hover:shadow-q-sm focus-within:border-q-brand">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-md border border-q-line px-1.5 py-[1px] text-[10px] font-medium leading-4 text-q-soft">
          <BookOpen className="size-3" />
          {trash ? 'در سطل زباله' : 'کتاب'}
        </span>
        {trash ? (
          <KebabMenu actions={actions} label={`کنش‌های ${book.title}`} />
        ) : (
          <div className="flex items-center gap-1">
            <span
              className={cn(
                'rounded-md px-1.5 py-[1px] text-[10px] font-semibold',
                BOOK_STATUS_TONE[book.status],
              )}
            >
              {BOOK_STATUS_LABEL[book.status]}
            </span>
            <KebabMenu actions={actions} label={`کنش‌های ${book.title}`} />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onOpen}
        className="mt-2 flex min-h-0 flex-1 flex-col text-start focus-visible:outline-none"
      >
        <h3 className="line-clamp-2 text-[13.5px] font-bold leading-6 text-q-ink">
          {book.title || 'کتاب بدون عنوان'}
        </h3>

        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-q-hover">
          <div
            className={cn(
              'h-full rounded-full transition-[width] duration-500',
              book.status === 'Failed' ? 'bg-q-correctness' : 'bg-q-brand',
            )}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
        <p className="mt-1.5 text-[11px] text-q-soft">
          {book.totalChunks > 0
            ? `${faNumber(book.processedChunks)} از ${faNumber(book.totalChunks)} بخش`
            : 'در انتظار بخش‌بندی'}
        </p>
      </button>

      <div className="mt-auto flex items-center gap-1.5 pt-3 text-[10.5px] leading-4 text-q-faint">
        <span className="size-1 shrink-0 rounded-full bg-current opacity-60" aria-hidden="true" />
        <span className="truncate">
          {trash
            ? 'قابل بازگردانی'
            : isBookProcessing(book.status)
              ? 'در حال پردازش…'
              : `بارگذاری ${timeAgo(book.createdAtUtc)}`}
        </span>
      </div>
    </article>
  )
}
