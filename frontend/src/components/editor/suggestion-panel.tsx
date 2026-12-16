'use client'

import { CheckCheck, ClipboardCheck, PenLine, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { countByCategory } from '@/lib/documents/categories'
import { CategoryScoreGrid } from '@/components/editor/category-score-grid'
import { SuggestionCard } from '@/components/editor/suggestion-card'
import { AiTab } from '@/components/editor/ai-tab'
import { InsightsTab } from '@/components/editor/insights-tab'
import { goalsSummary } from '@/components/editor/goals-dialog'
import { faNumber } from '@/lib/documents/format'
import type { CategoryKey, CategoryScore, DocumentGoals, DocumentSuggestion } from '@/types/document'
import type { EditorTextMap } from '@/lib/books/text-map'

export type PanelTab = 'suggestions' | 'ai' | 'insights'

const TABS: { value: PanelTab; label: string; icon: typeof ClipboardCheck }[] = [
  { value: 'suggestions', label: 'بررسی پیشنهادها', icon: ClipboardCheck },
  { value: 'ai', label: 'نگارش با هوش مصنوعی', icon: PenLine },
  { value: 'insights', label: 'بررسی سرقت و AI', icon: ShieldCheck },
]

/**
 * ستون کناری پیشنهادها، قرینهٔ پنل گرامرلی در RTL:
 * سه تب بالا، چهار دستهٔ رنگی، برچسب گروه و کارت‌های پیشنهاد.
 */
export function SuggestionPanel({
  tab,
  onTabChange,
  suggestions,
  filteredSuggestions,
  textMap,
  categories,
  score,
  goals,
  activeCategory,
  onCategoryChange,
  expandedId,
  activeId,
  busyId,
  applyingAll,
  onAcceptAll,
  onExpand,
  onActivate,
  onAccept,
  onDismiss,
  onException,
  exceptionTermFor,
  onApplyRewrite,
  documentId,
  className,
}: {
  tab: PanelTab
  onTabChange: (tab: PanelTab) => void
  suggestions: DocumentSuggestion[]
  filteredSuggestions: DocumentSuggestion[]
  textMap: EditorTextMap | null
  categories: CategoryScore[]
  score: number
  goals: DocumentGoals
  activeCategory: CategoryKey | null
  onCategoryChange: (key: CategoryKey | null) => void
  expandedId: string | null
  activeId: string | null
  busyId: string | null
  applyingAll: boolean
  onAcceptAll?: () => void
  onExpand: (id: string) => void
  onActivate: (id: string) => void
  onAccept: (suggestion: DocumentSuggestion) => void
  onDismiss: (suggestion: DocumentSuggestion) => void
  /** در ویرایشگر کتاب: افزودن عبارت به استثناهای همان کتاب. */
  onException?: (suggestion: DocumentSuggestion) => void
  /** عبارت پیشنهادی برای استثنا؛ اگر عبارت نتواند همین پیشنهاد را حذف کند null. */
  exceptionTermFor?: (suggestion: DocumentSuggestion) => string | null
  onApplyRewrite: (text: string) => Promise<void>
  documentId: string
  className?: string
}) {
  const counts = countByCategory(suggestions)
  const total = suggestions.length

  return (
    <aside className={cn('flex h-full min-h-0 flex-col bg-q-surface', className)}>
      <div className="grid shrink-0 grid-cols-3 border-b border-q-line">
        {TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.value

          return (
            <button
              key={item.value}
              type="button"
              onClick={() => onTabChange(item.value)}
              role="tab"
              aria-selected={active}
              className={cn(
                'relative flex min-h-[54px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] leading-4 transition',
                active ? 'text-q-brand-ink' : 'text-q-soft hover:text-q-ink',
              )}
            >
              <Icon className="size-[17px]" />
              <span className="line-clamp-2 text-center">{item.label}</span>
              {active && <span className="absolute inset-x-4 bottom-0 h-[2px] rounded-full bg-q-brand" />}
            </button>
          )
        })}
      </div>

      {tab === 'suggestions' && (
        <>
          <div className="shrink-0 px-4 pb-2 pt-3">
            <h2 className="text-[15px] font-semibold text-q-ink">
              بررسی پیشنهادها{' '}
              <span className="font-normal text-q-soft tabular-nums">({faNumber(total)})</span>
            </h2>
            <p className="mt-1 truncate text-[10.5px] text-q-faint">
              امتیاز {faNumber(score)} · {goalsSummary(goals)}
            </p>
          </div>

          <CategoryScoreGrid
            categories={categories}
            counts={counts}
            activeCategory={activeCategory}
            onCategoryChange={onCategoryChange}
          />

          <div className="shrink-0 border-t border-q-line px-4 pb-2 pt-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-q-ink">پیشنهادهای آمادهٔ بررسی</h3>
              <span className="shrink-0 rounded-full bg-q-hover px-2 py-1 text-xs font-medium tabular-nums text-q-ink" aria-live="polite">
                {faNumber(filteredSuggestions.length)} پیشنهاد
              </span>
            </div>
            {filteredSuggestions.length > 0 && (
              <p className="mt-1 text-xs leading-6 text-q-soft">هر پیشنهاد را باز کنید تا دو نسخه را مقایسه کنید.</p>
            )}
            {onAcceptAll && (total > 0 || applyingAll) && (
              <button
                type="button"
                onClick={onAcceptAll}
                disabled={applyingAll || Boolean(busyId)}
                className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-q-ink px-3 text-sm font-semibold text-q-surface hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-q-brand disabled:opacity-60"
              >
                <CheckCheck aria-hidden="true" className="size-4" />
                {applyingAll ? 'در حال اعمال…' : `اعمال همهٔ ${faNumber(total)} پیشنهاد این بخش`}
              </button>
            )}
          </div>

          <div className="q-scroll min-h-0 flex-1 space-y-2 overflow-y-auto bg-q-canvas px-3 pb-6 pt-3">
            {filteredSuggestions.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <span className="flex size-11 items-center justify-center rounded-full bg-q-brand-soft text-q-brand-ink">
                  <CheckCheck className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-q-ink">
                  {total === 0 ? 'پیشنهادی برای بررسی نیست' : 'این دسته پیشنهادی ندارد'}
                </p>
                <p className="mt-1 text-[11px] leading-5 text-q-soft">
                  {total === 0
                    ? 'موردی برای اصلاح پیدا نشد.'
                    : 'در این دسته پیشنهاد بازی نداریم.'}
                </p>
              </div>
            ) : (
              filteredSuggestions.map((suggestion) => (
                <div key={suggestion.id} data-card-anchor={suggestion.id}>
                  <SuggestionCard
                    suggestion={suggestion}
                    textMap={textMap}
                    expanded={expandedId === suggestion.id}
                    active={activeId === suggestion.id}
                    busy={applyingAll || busyId === suggestion.id}
                    onExpand={() => onExpand(suggestion.id)}
                    onActivate={() => onActivate(suggestion.id)}
                    onAccept={() => onAccept(suggestion)}
                    onDismiss={() => onDismiss(suggestion)}
                    onException={onException && exceptionTermFor?.(suggestion)
                      ? () => onException(suggestion)
                      : undefined}
                  />
                </div>
              ))
            )}
          </div>
        </>
      )}

      {tab === 'ai' && (
        <div className="q-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <AiTab documentId={documentId} onApply={onApplyRewrite} />
        </div>
      )}

      {tab === 'insights' && (
        <div className="q-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <InsightsTab documentId={documentId} />
        </div>
      )}
    </aside>
  )
}
