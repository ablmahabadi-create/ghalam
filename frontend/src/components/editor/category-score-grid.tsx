'use client'

import { cn } from '@/lib/utils'
import { CATEGORY_META, CATEGORY_ORDER } from '@/lib/documents/categories'
import { faNumber } from '@/lib/documents/format'
import type { CategoryKey, CategoryScore } from '@/types/document'

/**
 * کارت‌های امتیاز چهار دستهٔ ویرایشی (صحت، وضوح، جذابیت، لحن).
 * هر کارت تیتر خوانا، امتیاز درشت، نمودار پیشرفت و شمار موارد را نشان می‌دهد
 * و با کلیک، پیشنهادهای همان دسته را فیلتر می‌کند.
 */
export function CategoryScoreGrid({
  categories,
  counts,
  activeCategory,
  onCategoryChange,
}: {
  categories: CategoryScore[]
  counts: Record<CategoryKey, number>
  activeCategory: CategoryKey | null
  onCategoryChange: (key: CategoryKey | null) => void
}) {
  const byKey = new Map(categories.map((item) => [item.categoryKey, item]))

  return (
    <section className="shrink-0 border-b border-q-line px-3 pb-3 pt-2.5">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-[12px] font-bold text-q-soft">امتیاز دسته‌ها</h3>
        <span className="text-[10.5px] text-q-faint">برای فیلتر پیشنهادها بزنید</span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {CATEGORY_ORDER.map((key) => {
          const meta = CATEGORY_META[key]
          const Icon = meta.icon
          const item = byKey.get(key)
          const value = Math.max(0, Math.min(100, item?.score ?? 100))
          const issues = counts[key] ?? 0
          const active = activeCategory === key

          return (
            <button
              key={key}
              type="button"
              onClick={() => onCategoryChange(active ? null : key)}
              aria-pressed={active}
              title={`${meta.label} — ${meta.hint}`}
              className={cn(
                'group flex flex-col rounded-[10px] border p-2.5 text-start transition',
                active
                  ? 'border-transparent'
                  : 'border-q-line bg-q-surface hover:border-[#d7dbe1] hover:shadow-q-sm',
              )}
              style={
                active
                  ? { background: meta.soft, boxShadow: `inset 0 0 0 1.5px ${meta.color}` }
                  : undefined
              }
            >
              <span className="flex items-center gap-1.5">
                <span
                  className="flex size-[22px] shrink-0 items-center justify-center rounded-[6px]"
                  style={{ background: meta.soft, color: meta.color }}
                >
                  <Icon className="size-3.5" />
                </span>
                <span className="truncate text-[13px] font-bold text-q-ink">{meta.label}</span>
                <span
                  className="ms-auto text-[16px] font-extrabold leading-none tabular-nums"
                  style={{ color: meta.color }}
                >
                  {faNumber(value)}
                </span>
              </span>

              <span className="mt-2 flex h-[5px] overflow-hidden rounded-full bg-q-hover">
                <span
                  className="h-full rounded-full transition-[width] duration-300 ease-out"
                  style={{ width: `${value}%`, background: meta.color }}
                />
              </span>

              <span className="mt-1.5 flex items-center justify-between gap-1 text-[10.5px] leading-4">
                <span className="shrink-0 font-medium tabular-nums text-q-soft">
                  {issues > 0 ? `${faNumber(issues)} مورد` : 'بی‌مورد'}
                </span>
                <span className="truncate text-q-faint">{active ? 'فیلتر فعال' : meta.hint}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
