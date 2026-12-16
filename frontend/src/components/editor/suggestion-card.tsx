'use client'

import { useCallback, useId } from 'react'
import { Check, ChevronDown, Info, Minus, Plus, ShieldOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_META } from '@/lib/documents/categories'
import { changeLabel, suggestionPreview } from '@/lib/books/suggestion-preview'
import type { EditorTextMap } from '@/lib/books/text-map'
import type { DocumentSuggestion } from '@/types/document'

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-q-brand'

export function SuggestionCard({
  suggestion,
  textMap,
  expanded,
  active,
  busy,
  onExpand,
  onActivate,
  onAccept,
  onDismiss,
  onException,
}: {
  suggestion: DocumentSuggestion
  textMap: EditorTextMap | null
  expanded: boolean
  active: boolean
  busy: boolean
  onExpand: () => void
  onActivate: () => void
  onAccept: () => void
  onDismiss: () => void
  /** وقتی کتاب مشخص است: این عبارت دیگر در همین کتاب پیشنهاد نگیرد. */
  onException?: () => void
}) {
  const detailsId = useId()
  const meta = CATEGORY_META[suggestion.categoryKey]
  const Icon = meta.icon
  const isDeletion = suggestion.suggestedText.length === 0
  const { before, after } = suggestionPreview(textMap, suggestion)
  const originalLabel = changeLabel(suggestion.originalText)
  const proposedLabel = changeLabel(suggestion.suggestedText)
  const renderExcerpt = useCallback(
    (value: string, fallback: string) => {
      const combined = before + value + after
      if (!combined.replace(/[\s\u200c]/gu, '')) return fallback
      return (
        <>
          {before}
          <mark
            className="bg-transparent font-bold text-inherit underline decoration-current underline-offset-4"
            style={{ color: meta.color }}
          >
            {value}
          </mark>
          {after}
        </>
      )
    },
    [before, after, meta.color],
  )

  const cardClasses = cn(
    'group relative flex flex-col rounded-xl border p-3 text-start transition-colors motion-reduce:transition-none',
    expanded || active
      ? 'border-q-brand shadow-q-sm ring-1 ring-q-brand/20 bg-q-surface/95'
      : 'border-q-line bg-q-surface hover:border-q-brand/50',
  )

  return (
    <article
      onMouseEnter={onActivate}
      onFocus={onActivate}
      aria-busy={busy}
      className={cardClasses}
    >
      <span
        className={cn(
          'absolute top-3 start-3 z-10 flex size-7 shrink-0 items-center justify-center rounded-lg',
          `bg-[${meta.soft}] text-[${meta.color}]`,
        )}
        aria-hidden="true"
      >
        <Icon className="size-4" />
      </span>

      <button
        type="button"
        onClick={onExpand}
        aria-expanded={expanded}
        aria-controls={detailsId}
        className={cn(
          'block w-full rounded-lg p-3 pr-10 text-start transition-colors',
          active || expanded ? 'bg-q-brand/10' : 'hover:bg-q-hover/50',
          focusRing,
        )}
      >
        <div className="flex items-center gap-2">
          <span className="sr-only">{suggestion.title}</span>
          <span className="min-w-0 flex-1 break-words text-sm font-semibold leading-6 text-q-ink">
            {suggestion.title}
          </span>
          {suggestion.severity === 'High' && (
            <span className="shrink-0 rounded-full border border-q-line/50 px-2 py-0.5 text-[10px] font-medium text-q-ink">
              مهم
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'ms-auto size-4 shrink-0 text-q-soft transition-transform duration-200',
              expanded && 'rotate-180',
            )}
          />
        </div>

        {!expanded && (
          <span className="mt-2.5 block rounded-lg bg-q-brand-soft/50 border border-q-brand/20 px-3 py-2 text-[12px] leading-6 text-q-ink">
            <span className="block text-xs font-medium text-q-soft uppercase tracking-wider">
              نسخهٔ پیشنهادی
            </span>
            <span dir="auto" className="line-clamp-2 whitespace-pre-wrap break-words text-sm">
              {renderExcerpt(suggestion.suggestedText, proposedLabel ?? 'حذف این بخش')}
            </span>
          </span>
        )}
      </button>

      <div id={detailsId} hidden={!expanded} className="px-3 pb-3">
        {expanded && (
          <>
            <dl className="space-y-3">
              <div className="rounded-lg border border-q-line bg-q-hover px-3 py-2">
                <dt className="flex items-center gap-1.5 text-[10px] font-medium text-q-soft uppercase tracking-wider">
                  <Minus aria-hidden="true" className="size-3.5 text-q-correctness" />
                  متن فعلی
                </dt>
                <dd dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-start text-sm leading-7 text-q-ink">
                  {renderExcerpt(suggestion.originalText, originalLabel ?? 'محل افزودن متن')}
                </dd>
                {originalLabel && (
                  <dd className="mt-1 text-[10px] text-q-soft">بخش تغییر: {originalLabel}</dd>
                )}
              </div>
              <div className="rounded-lg border border-q-brand/30 bg-q-brand-soft/40 px-3 py-2">
                <dt className="flex items-center gap-1.5 text-[10px] font-medium text-q-soft uppercase tracking-wider">
                  <Plus aria-hidden="true" className="size-3.5 text-q-brand-ink" />
                  نسخهٔ پیشنهادی
                </dt>
                <dd dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-start text-sm font-semibold leading-7 text-q-ink">
                  {renderExcerpt(suggestion.suggestedText, proposedLabel ?? 'حذف این بخش')}
                </dd>
                {(proposedLabel || isDeletion) && (
                  <dd className="mt-1 text-[10px] text-q-soft">
                    {isDeletion ? 'بخش مشخص‌شده حذف می‌شود.' : 'بخش تغییر: ' + proposedLabel}
                  </dd>
                )}
              </div>
            </dl>
            {suggestion.explanation?.trim() && (
              <div className="mt-3 flex items-start gap-2 text-q-soft">
                <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-q-ink">چرا این تغییر؟</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-6">
                    {suggestion.explanation}
                  </p>
                </div>
              </div>
            )}
            <div className="mt-3.5 flex flex-wrap gap-2 border-t border-q-line pt-3">
              <button
                type="button"
                disabled={busy}
                onClick={onAccept}
                className={cn(
                  'inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-q-ink px-3 text-xs font-semibold text-q-surface hover:opacity-90 disabled:opacity-60 transition',
                  focusRing,
                )}
              >
                <Check aria-hidden="true" className="size-4" />
                {busy ? 'در حال ثبت…' : isDeletion ? 'حذف از متن' : 'اعمال پیشنهاد'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onDismiss}
                className={cn(
                  'min-h-10 flex-1 rounded-lg border border-q-line px-3 text-xs font-semibold text-q-ink hover:bg-q-hover disabled:opacity-60 transition',
                  focusRing,
                )}
              >
                حفظ متن فعلی
              </button>
            </div>
            {onException && (
              <div className="mt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onException}
                  className={cn(
                    'inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-q-line bg-q-canvas px-3 text-xs font-medium text-q-soft transition-colors hover:border-q-brand/60 hover:text-q-brand-ink disabled:opacity-60',
                    focusRing,
                  )}
                >
                  <ShieldOff aria-hidden="true" className="size-4" />
                  این عبارت در این کتاب استثنا شود
                </button>
                <p className="mt-1.5 text-[10.5px] leading-5 text-q-faint">
                  بعد از این، برای همین عبارت در این کتاب پیشنهادی نشان داده نمی‌شود. از «شیوه‌نامهٔ کتاب» می‌توانید بازگردانید.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  )
}
