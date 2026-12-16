'use client'

import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_META } from '@/lib/documents/categories'
import { changeLabel } from '@/lib/documents/suggestion-preview'
import type { DocumentSuggestion } from '@/types/document'

const focusRing = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-q-brand'

interface SuggestionBubbleProps {
  suggestion: DocumentSuggestion
  open: boolean
  anchorRef: React.RefObject<HTMLElement | null>
  onClose: () => void
  onAccept: () => void
  onDismiss: () => void
  busy?: boolean
}

export function SuggestionBubble({
  suggestion,
  open,
  anchorRef,
  onClose,
  onAccept,
  onDismiss,
  busy = false,
}: SuggestionBubbleProps) {
  const meta = CATEGORY_META[suggestion.categoryKey]
  const bubbleRef = useRef<HTMLDivElement | null>(null)
  const isDeletion = suggestion.suggestedText.length === 0
  const originalLabel = changeLabel(suggestion.originalText)
  const proposedLabel = changeLabel(suggestion.suggestedText)

  const positionBubble = useCallback(() => {
    const anchor = anchorRef.current
    const bubble = bubbleRef.current
    if (!open || !anchor || !bubble) return

    const rect = anchor.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    const viewportWidth = window.innerWidth

    const preferTop = rect.top > 170
    const top = preferTop ? rect.top - 14 : rect.bottom + 8
    const left = Math.min(Math.max(rect.left + rect.width / 2 - 150, 12), viewportWidth - 312)

    bubble.style.top = `${top}px`
    bubble.style.left = `${left}px`
  }, [open, anchorRef])

  useEffect(() => {
    if (open) {
      requestAnimationFrame(positionBubble)
      const onEsc = (event: KeyboardEvent) => {
        if (event.key === 'Escape') onClose()
      }
      const onClickOutside = (event: MouseEvent) => {
        if (
          bubbleRef.current &&
          !bubbleRef.current.contains(event.target as Node) &&
          anchorRef.current &&
          !anchorRef.current.contains(event.target as Node)
        ) {
          onClose()
        }
      }
      document.addEventListener('keydown', onEsc)
      document.addEventListener('mousedown', onClickOutside)
      return () => {
        document.removeEventListener('keydown', onEsc)
        document.removeEventListener('mousedown', onClickOutside)
      }
    }
  }, [open, anchorRef, onClose])

  if (!open) return null

  return (
    <div
      className="fixed z-[60] pointer-events-none"
      style={{ top: 0, left: 0 }}
    >
      <div
        ref={bubbleRef}
        className={cn(
          'pointer-events-auto z-[61] flex w-[300px] flex-col rounded-xl border shadow-q-md ring-1 ring-q-brand/20 bg-q-surface transition-all',
          open ? 'animate-in fade-in zoom-in duration-200' : 'hidden',
        )}
      >
        <div className="flex items-center gap-2 rounded-t-xl px-3 py-2 border-b border-q-line/50 bg-q-surface/50">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg" style={{ background: meta.soft, color: meta.color }}>
            <span className="size-3.5">{/* colored icon via CSS variable fallback */}</span>
          </span>
          <span className="min-w-0 flex-1 text-[11.5px] font-semibold leading-5 text-q-ink truncate">
            {suggestion.title}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-q-soft hover:bg-q-hover hover:text-q-ink transition"
            aria-label="بستن"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <div className="p-3 space-y-3">
          <div className="rounded-lg border border-q-line bg-q-hover p-2">
            <dt className="flex items-center gap-1 text-[10px] font-medium text-q-soft">
              <X className="size-3.5 text-q-correctness" aria-hidden="true" />
              متن فعلی
            </dt>
            <dd dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-q-ink">
              {suggestion.originalText || (originalLabel ?? 'نوشتن این بخش')}
            </dd>
          </div>

          <div className="rounded-lg border border-q-brand/30 bg-q-brand-soft/40 p-2">
            <dt className="flex items-center gap-1 text-[10px] font-medium text-q-soft">
              <Check className="size-3.5 text-q-brand-ink" aria-hidden="true" />
              نسخهٔ پیشنهادی
            </dt>
            <dd dir="auto" className="mt-1.5 whitespace-pre-wrap break-words text-sm font-semibold leading-6 text-q-ink">
              {suggestion.suggestedText || (proposedLabel ?? 'حذف این بخش')}
            </dd>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onAccept}
              className={cn(
                'inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-q-ink px-3 text-xs font-semibold text-q-surface hover:opacity-90 disabled:opacity-60 transition',
                focusRing,
              )}
            >
              <Check className="size-3.5" aria-hidden="true" />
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

          {suggestion.explanation?.trim() && (
            <div className="mt-2 pt-2 border-t border-q-line/50 text-q-soft">
              <p className="text-[10px] font-semibold mb-1">چرا این تغییر؟</p>
              <p className="text-[10.5px] leading-5">{suggestion.explanation}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}