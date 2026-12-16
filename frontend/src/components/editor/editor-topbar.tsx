'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BookOpen, Check, CloudOff, Loader2, Menu, PanelLeft, Target } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CATEGORY_ORDER, CATEGORY_META } from '@/lib/documents/categories'
import { faNumber } from '@/lib/documents/format'
import type { CategoryScore } from '@/types/document'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === 'idle') return null

  if (state === 'saving') {
    return (
      <span className="hidden items-center gap-1 text-[10.5px] text-q-faint sm:flex" title="در حال ذخیره">
        <Loader2 className="size-3 animate-spin" />
      </span>
    )
  }

  if (state === 'error') {
    return (
      <span className="flex items-center gap-1 text-[10.5px] text-[var(--q-correctness)]" title="ذخیره نشد">
        <CloudOff className="size-3.5" />
      </span>
    )
  }

  return (
    <span className="hidden items-center gap-1 text-[10.5px] text-q-faint sm:flex" title="همهٔ تغییرها ذخیره شد">
      <Check className="size-3.5 text-q-brand-ink" />
    </span>
  )
}

/** نوار بالای ویرایشگر، قرینهٔ نوار گرامرلی: برند و منو در راست، عنوان وسط، اهداف و امتیاز کنار. */
export function EditorTopbar({
  title,
  onTitleChange,
  onTitleCommit,
  saveState,
  score,
  analyzing,
  categories,
  onOpenDrawer,
  onOpenGoals,
  onOpenPanel,
  panelOpen,
  onTogglePreview,
  previewOpen,
  titleReadOnly = false,
  showGoals = true,
}: {
  title: string
  onTitleChange: (value: string) => void
  onTitleCommit: () => void
  saveState: SaveState
  score: number
  analyzing?: boolean
  categories: CategoryScore[]
  onOpenDrawer: () => void
  onOpenGoals: () => void
  onOpenPanel: () => void
  panelOpen: boolean
  onTogglePreview: () => void
  previewOpen: boolean
  titleReadOnly?: boolean
  showGoals?: boolean
}) {
  const [scoreOpen, setScoreOpen] = useState(false)
  const scoreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!scoreOpen) return

    const onPointerDown = (event: MouseEvent): void => {
      if (scoreRef.current && !scoreRef.current.contains(event.target as Node)) setScoreOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setScoreOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [scoreOpen])

  const categoryMap = new Map(categories.map((item) => [item.categoryKey, item]))

  return (
    <header className="q-no-print relative z-30 flex h-12 shrink-0 items-center gap-1 border-b border-q-line bg-q-surface px-2 sm:gap-1.5 sm:px-3">
      <Link
        href="/library"
        className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-q-brand text-[11px] font-extrabold text-white"
        aria-label="بازگشت به اسناد"
        title="بازگشت به اسناد"
      >
        ق
      </Link>

      <button
        type="button"
        onClick={onOpenDrawer}
        className="inline-flex size-8 items-center justify-center rounded-[4px] text-[#3f4a57] transition hover:bg-q-hover"
        aria-label="منوی سند"
        title="منو"
      >
        <Menu className="size-[18px]" />
      </button>

      <div className="mx-auto flex min-w-0 flex-1 items-center justify-center gap-1.5">
        <input
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          onBlur={onTitleCommit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
          readOnly={titleReadOnly}
          aria-label="عنوان سند"
          placeholder="سند بدون عنوان"
          className="w-full max-w-[120px] truncate rounded-md border border-transparent bg-transparent px-2 py-1 text-center text-[13px] text-[#3f4a57] outline-none transition hover:border-q-line focus:border-[#cfd4dc] focus:bg-q-surface sm:max-w-[260px]"
        />
        <SaveIndicator state={saveState} />

        {showGoals && <button
          type="button"
          onClick={onOpenGoals}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[#cfd4dc] px-1.5 text-[11.5px] font-medium text-[#3f4a57] transition hover:bg-q-hover sm:px-2"
          title="اهداف نگارشی"
        >
          <Target className="size-3.5" />
          <span className="hidden sm:inline">اهداف</span>
        </button>}

        <div className="relative shrink-0" ref={scoreRef}>
          <button
            type="button"
            onClick={() => setScoreOpen((value) => !value)}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-[#cfd4dc] px-1.5 text-[11.5px] text-[#3f4a57] transition hover:bg-q-hover sm:px-2"
            aria-expanded={scoreOpen}
            title="امتیاز کلی سند"
          >
            {analyzing && <Loader2 className="size-3 animate-spin text-q-faint" />}
            <span className="font-semibold tabular-nums">{faNumber(score)}</span>
            <span className="hidden sm:inline">امتیاز کلی</span>
          </button>

        {scoreOpen && (
          <div className="absolute end-0 top-9 z-40 w-[21rem] rounded-[10px] border border-q-line bg-q-surface p-3.5 shadow-q-md">
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-full bg-q-brand-soft text-[18px] font-bold tabular-nums text-q-brand-ink">
                {faNumber(score)}
              </span>
              <div>
                <p className="text-[13.5px] font-bold text-q-ink">امتیاز کلی</p>
                <p className="text-[11px] text-q-soft">میانگین وزنی چهار دستهٔ ویرایشی</p>
              </div>
            </div>

            <div className="mt-3.5 space-y-3">
              {CATEGORY_ORDER.map((key) => {
                const meta = CATEGORY_META[key]
                const Icon = meta.icon
                const item = categoryMap.get(key)
                const value = Math.max(0, Math.min(100, item?.score ?? 100))

                return (
                  <div key={key}>
                    <div className="flex items-center gap-2">
                      <span
                        className="flex size-[24px] shrink-0 items-center justify-center rounded-[7px]"
                        style={{ background: meta.soft, color: meta.color }}
                      >
                        <Icon className="size-[15px]" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold leading-5 text-q-ink">{meta.label}</p>
                        <p className="truncate text-[10.5px] leading-4 text-q-faint">{meta.hint}</p>
                      </div>
                      <span
                        className="shrink-0 text-[15px] font-extrabold tabular-nums"
                        style={{ color: meta.color }}
                      >
                        {faNumber(value)}
                      </span>
                      <span className="shrink-0 text-[10.5px] tabular-nums text-q-faint">
                        {faNumber(item?.issueCount ?? 0)} مورد
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-q-hover">
                      <div
                        className="h-full rounded-full transition-[width] duration-300"
                        style={{ width: `${value}%`, background: meta.color }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
        </div>
      </div>

      <button
        type="button"
        onClick={onTogglePreview}
        className={cn(
          'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-1.5 text-[11.5px] font-medium transition sm:px-2',
          previewOpen
            ? 'border-q-brand bg-q-brand-soft text-q-brand-ink'
            : 'border-[#cfd4dc] text-[#3f4a57] hover:bg-q-hover',
        )}
        aria-pressed={previewOpen}
        title="پیش‌نمایش چاپ کتاب"
      >
        <BookOpen className="size-3.5" />
        <span className="hidden md:inline">پیش‌نمایش چاپ</span>
      </button>

      <button
        type="button"
        onClick={onOpenPanel}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-[4px] transition lg:hidden',
          panelOpen ? 'bg-q-brand-soft text-q-brand-ink' : 'text-q-soft hover:bg-q-hover',
        )}
        aria-label="پنل پیشنهادها"
        title="پنل پیشنهادها"
      >
        <PanelLeft className="size-4" />
      </button>
    </header>
  )
}
