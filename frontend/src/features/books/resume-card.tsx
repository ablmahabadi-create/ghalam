'use client'

import Link from 'next/link'
import { ArrowLeft, BookOpen } from 'lucide-react'
import { faNumber, timeAgo } from '@/lib/documents/format'
import { BOOK_STATUS_LABEL } from '@/features/books/status'
import type { EditorResumePoint } from '@/types/book'

/**
 * کارت «ادامه از همان‌جا»: آخرین کتابی که کاربر در آن بوده، بخش و زمان آخرین بازدید.
 * نقطهٔ ادامه در سرور ذخیره می‌شود؛ پس روی دستگاه دیگر هم در دسترس است.
 */
export function ResumeCard({ point }: { point: EditorResumePoint }) {
  const ready = point.status === 'Ready'
  const position = point.totalChunks > 0
    ? `بخش ${faNumber(point.chunkIndex + 1)} از ${faNumber(point.totalChunks)}`
    : 'در حال آماده‌سازی بخش‌ها'
  const chapter = point.chunkTitle?.trim()

  return (
    <section
      aria-labelledby="resume-heading"
      className="mb-7 overflow-hidden rounded-2xl border border-q-brand/30 bg-gradient-to-l from-q-brand-soft via-q-surface to-q-surface p-4 shadow-q-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-q-brand-soft text-q-brand-ink">
          <BookOpen aria-hidden="true" className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wide text-q-brand-ink">ادامه از همان‌جا</p>
          <h2 id="resume-heading" className="mt-0.5 truncate text-base font-bold text-q-ink">{point.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-q-soft">
            <span className="tabular-nums">{position}</span>
            {chapter && <><span aria-hidden="true">·</span><span className="min-w-0 truncate">{chapter}</span></>}
            <span aria-hidden="true">·</span>
            <span>آخرین بازدید {timeAgo(point.lastOpenedAtUtc)}</span>
          </p>
        </div>
        {ready ? (
          <Link
            href={`/editor/${point.bookId}`}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-q-ink px-4 text-sm font-semibold text-q-surface transition hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-q-brand"
          >
            ادامهٔ ویرایش
            <ArrowLeft aria-hidden="true" className="size-4" />
          </Link>
        ) : (
          <span className="rounded-xl border border-q-line bg-q-surface px-3 py-2 text-xs font-medium text-q-soft">
            {BOOK_STATUS_LABEL[point.status]}
          </span>
        )}
      </div>
    </section>
  )
}
