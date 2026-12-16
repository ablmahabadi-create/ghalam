'use client'

import { Check, Loader2, X } from 'lucide-react'
import { qBtn } from '@/components/docs/ui'
import { faNumber } from '@/lib/documents/format'
import { cn } from '@/lib/utils'
import type { BookChunk, BookSuggestionCategory } from '@/types/book'

const CATEGORY_LABEL: Record<BookSuggestionCategory, string> = {
  Correctness: 'صحت',
  Clarity: 'وضوح',
  Engagement: 'جذابیت',
  Delivery: 'لحن',
}

const CATEGORY_TONE: Record<BookSuggestionCategory, string> = {
  Correctness: 'bg-q-correctness-soft text-q-correctness',
  Clarity: 'bg-q-clarity-soft text-q-clarity',
  Engagement: 'bg-q-engagement-soft text-q-engagement',
  Delivery: 'bg-q-delivery-soft text-q-delivery',
}

const CATEGORY_DOT: Record<BookSuggestionCategory, string> = {
  Correctness: 'bg-q-correctness',
  Clarity: 'bg-q-clarity',
  Engagement: 'bg-q-engagement',
  Delivery: 'bg-q-delivery',
}

/** نمایش یک چانک: متن اصلی، متن ویراسته و پیشنهادهای قابل پذیرش/رد. */
export function ChunkReview({
  chunk,
  decidingId,
  onDecide,
}: {
  chunk: BookChunk
  decidingId: string | null
  onDecide: (suggestionId: string, accept: boolean) => void
}) {
  const edited = chunk.editedText ?? chunk.originalText
  const hasEdit = chunk.editedText !== null && chunk.editedText !== chunk.originalText
  const pendingCount = chunk.suggestions.filter((item) => item.status === 'Pending').length

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-q-line pb-3">
        <h2 className="text-[15px] font-bold text-q-ink">
          {chunk.chapterTitle || `بخش ${faNumber(chunk.chunkIndex + 1)}`}
        </h2>
        <span className="rounded-md border border-q-line px-1.5 py-[1px] text-[10.5px] font-medium text-q-soft">
          {faNumber(chunk.wordCount)} واژه
        </span>
        {hasEdit && (
          <span className="rounded-md bg-q-brand-soft px-1.5 py-[1px] text-[10.5px] font-semibold text-q-brand-ink">
            ویرایش‌شده
          </span>
        )}
        <span className="ms-auto text-[11px] text-q-faint">
          {pendingCount > 0
            ? `${faNumber(pendingCount)} پیشنهاد در انتظار تصمیم`
            : 'بدون پیشنهاد باز'}
        </span>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-q-line bg-q-canvas/60 p-3.5">
          <p className="mb-2 text-[11.5px] font-bold text-q-soft">متن اصلی</p>
          <p className="q-scroll max-h-[420px] overflow-y-auto whitespace-pre-wrap text-[13px] leading-8 text-q-ink">
            {chunk.originalText}
          </p>
        </div>

        <div className="rounded-xl border border-q-line bg-q-surface p-3.5">
          <p className="mb-2 text-[11.5px] font-bold text-q-soft">متن ویرایش‌شده</p>
          <p className="q-scroll max-h-[420px] overflow-y-auto whitespace-pre-wrap text-[13px] leading-8 text-q-ink">
            {edited}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <h3 className="text-[13px] font-bold text-q-ink">پیشنهادهای ویرایشی</h3>

        {chunk.suggestions.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-q-line px-3 py-6 text-center text-[12.5px] text-q-soft">
            برای این بخش پیشنهادی ثبت نشده است.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {chunk.suggestions.map((suggestion) => {
              const busy = decidingId === suggestion.id
              const pending = suggestion.status === 'Pending'

              return (
                <li
                  key={suggestion.id}
                  className={cn(
                    'rounded-xl border border-q-line bg-q-surface p-3.5',
                    !pending && 'opacity-70',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11.5px] font-bold',
                        CATEGORY_TONE[suggestion.category],
                      )}
                    >
                      <span className={cn('size-1.5 rounded-full', CATEGORY_DOT[suggestion.category])} />
                      {CATEGORY_LABEL[suggestion.category]}
                    </span>

                    {suggestion.status === 'Accepted' && (
                      <span className="text-[11px] font-semibold text-q-brand-ink">پذیرفته شد</span>
                    )}
                    {suggestion.status === 'Dismissed' && (
                      <span className="text-[11px] font-semibold text-q-faint">رد شد</span>
                    )}

                    <div className="ms-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        className={qBtn.primary}
                        disabled={!pending || busy}
                        onClick={() => onDecide(suggestion.id, true)}
                      >
                        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                        پذیرش
                      </button>
                      <button
                        type="button"
                        className={qBtn.outline}
                        disabled={!pending || busy}
                        onClick={() => onDecide(suggestion.id, false)}
                      >
                        <X className="size-3.5" />
                        رد
                      </button>
                    </div>
                  </div>

                  <p className="mt-2.5 flex flex-wrap items-baseline gap-1.5 text-[12.5px] leading-7">
                    <span className="rounded bg-[var(--q-correctness-soft)] px-1 text-[var(--q-correctness)] line-through">
                      {suggestion.originalText}
                    </span>
                    <span className="text-q-faint">←</span>
                    <span className="rounded bg-q-brand-soft px-1 font-medium text-q-brand-ink">
                      {suggestion.suggestedText}
                    </span>
                  </p>

                  {suggestion.explanation && (
                    <p className="mt-1 text-[11.5px] leading-6 text-q-soft">{suggestion.explanation}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
