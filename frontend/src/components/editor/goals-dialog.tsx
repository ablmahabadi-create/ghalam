'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { Check, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DocumentGoals } from '@/types/document'

/** کلید ذخیرهٔ ترجیح نمایش پنجرهٔ اهداف هنگام ساخت سند جدید. */
export const GOALS_SHOW_ON_NEW_KEY = 'qalam.goals.show-on-new'

/** آیا پنجرهٔ اهداف هنگام شروع سند تازه نمایش داده شود. */
export function shouldShowGoalsOnNew(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const stored = window.localStorage.getItem(GOALS_SHOW_ON_NEW_KEY)
    return stored === null ? true : stored === '1'
  } catch {
    return true
  }
}

/** ذخیرهٔ ترجیح نمایش پنجرهٔ اهداف. */
export function setShowGoalsOnNew(value: boolean): void {
  try {
    window.localStorage.setItem(GOALS_SHOW_ON_NEW_KEY, value ? '1' : '0')
  } catch {
    // دسترسی به حافظهٔ محلی ممکن نیست؛ نادیده گرفته می‌شود.
  }
}

const INTENT_KEY = 'qalam.goals.intent'

const AUDIENCES = [
  { value: 'عمومی', description: 'مخاطب عام؛ توضیح اصطلاحات تخصصی لازم است.' },
  {
    value: 'آگاه',
    description: 'آگاه (پیش‌فرض): مخاطب برای خواندن و درک مطلب نیازمند تمرکز است.',
  },
  { value: 'متخصص', description: 'متخصص؛ اصطلاحات فنی بدون توضیح پذیرفته می‌شود.' },
] as const

const TONES = [
  { value: 'صمیمی', description: 'صمیمی: زبان محاوره‌ای و جمله‌های کوتاه آزاد است.' },
  {
    value: 'خنثی',
    description: 'خنثی (پیش‌فرض): زبان عامیانه را محدود می‌کند اما عبارات محاوره‌ای استاندارد را می‌پذیرد.',
  },
  { value: 'رسمی', description: 'رسمی: لحن اداری و بدون شکستن قواعد نگارش رسمی.' },
] as const

const DOMAINS = ['دانشگاهی', 'کسب‌وکار', 'عمومی', 'ایمیل', 'گفتاری', 'خلاقانه'] as const

const INTENTS = ['اطلاع‌رسانی', 'توصیف', 'اقناع', 'روایت'] as const

const DEFAULTS = { audience: 'آگاه', tone: 'خنثی', format: 'عمومی' }

/** نشان هدف با فلش، نزدیک به نشان گرامرلی. */
function GoalMark() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="size-[54px] shrink-0 text-[#0e7d62]"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="21" cy="27" r="16" />
      <circle cx="21" cy="27" r="8" />
      <path d="M21 27 41 7" />
      <path d="M36 4.5 43.5 12" strokeWidth="3.2" />
      <path d="M32.5 12.5 35.5 15.5" />
    </svg>
  )
}

function Pills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly T[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = value === option

        return (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={selected}
            className={cn(
              'h-7 rounded-[3px] border px-3 text-[12.5px] transition',
              selected
                ? 'border-[#0e7d62] bg-[#0e7d62] font-medium text-white'
                : 'border-[#d7dce3] bg-white text-[#3f4a57] hover:border-[#b9c1cc] hover:bg-[#f7f8fa]',
            )}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

function Row({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="grid grid-cols-[80px_1fr] items-start gap-x-4 py-4">
      <div className="pt-1 text-[13.5px] font-semibold text-q-ink">{label}</div>
      <div>
        {children}
        {hint && <p className="mt-2.5 text-[12px] leading-5 text-[#5f6b7a]">{hint}</p>}
      </div>
    </div>
  )
}

/**
 * پنجرهٔ «تعیین اهداف»، بازنویسی‌شده مطابق مودال Set goals گرامرلی (RTL):
 * نشان هدف، چهار ردیف انتخاب قرصی (مخاطب، لحن، دامنه، قصد)، توضیح زیر هر ردیف
 * و نوار پایانی با چک‌باکس، بازنشانی و دکمهٔ پایان.
 */
export function GoalsDialog({
  open,
  goals,
  documentId,
  busy,
  onClose,
  onSave,
}: {
  open: boolean
  goals: DocumentGoals
  documentId?: string
  busy?: boolean
  onClose: () => void
  onSave: (goals: DocumentGoals) => void
}) {
  const [audience, setAudience] = useState<DocumentGoals['audience']>(goals.audience ?? DEFAULTS.audience)
  const [tone, setTone] = useState<DocumentGoals['tone']>(goals.tone ?? DEFAULTS.tone)
  const [format, setFormat] = useState<DocumentGoals['format']>(goals.format ?? DEFAULTS.format)
  const [intent, setIntent] = useState<string | null>(null)
  const [showOnNew, setShowOnNew] = useState(true)

  useEffect(() => {
    if (!open) return

    setAudience(goals.audience ?? DEFAULTS.audience)
    setTone(goals.tone ?? DEFAULTS.tone)
    setFormat(goals.format ?? DEFAULTS.format)
    setShowOnNew(shouldShowGoalsOnNew())

    try {
      setIntent(window.localStorage.getItem(`${INTENT_KEY}.${documentId ?? 'default'}`))
    } catch {
      setIntent(null)
    }
  }, [open, goals, documentId])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const audienceDescription = AUDIENCES.find((item) => item.value === audience)?.description
  const toneDescription = TONES.find((item) => item.value === tone)?.description

  function handleIntent(value: string): void {
    setIntent(value)
    try {
      window.localStorage.setItem(`${INTENT_KEY}.${documentId ?? 'default'}`, value)
    } catch {
      // ذخیرهٔ قصد اختیاری است.
    }
  }

  function handleShowOnNew(value: boolean): void {
    setShowOnNew(value)
    setShowGoalsOnNew(value)
  }

  function handleDone(): void {
    const next: DocumentGoals = {
      audience: audience || null,
      tone: tone || null,
      format: format || null,
    }

    const unchanged =
      next.audience === goals.audience && next.tone === goals.tone && next.format === goals.format

    if (unchanged) {
      onClose()
      return
    }

    onSave(next)
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-[#eef1f5]/85 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="تعیین اهداف"
        className="relative flex max-h-[92vh] w-full max-w-[588px] flex-col overflow-y-auto rounded-[6px] bg-white px-8 pb-6 pt-7 shadow-[0_24px_60px_-16px_rgba(16,24,40,0.35)]"
      >
        <div className="flex items-start gap-5">
          <GoalMark />
          <div className="min-w-0 pt-0.5">
            <h2 className="text-[23px] font-bold leading-8 text-[#1f2430]">تعیین اهداف</h2>
            <p className="mt-1.5 max-w-[400px] text-[13px] leading-6 text-[#5f6b7a]">
              برای دریافت پیشنهادهای نوشتاری متناسب، اهداف و مخاطب خود را مشخص کنید.
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-q-line" />

        <div className="divide-y divide-q-line">
          <Row label="مخاطب" hint={audienceDescription}>
            <Pills
              options={AUDIENCES.map((item) => item.value)}
              value={(audience as (typeof AUDIENCES)[number]['value']) || null}
              onChange={setAudience}
            />
          </Row>

          <Row label="لحن" hint={toneDescription}>
            <Pills
              options={TONES.map((item) => item.value)}
              value={(tone as (typeof TONES)[number]['value']) || null}
              onChange={setTone}
            />
          </Row>

          <div className="grid grid-cols-[80px_1fr] items-start gap-x-4 gap-y-2.5 py-4">
            <div className="pt-1 text-[13.5px] font-semibold text-q-ink">دامنه</div>
            <div>
              <Pills
                options={DOMAINS}
                value={(format as (typeof DOMAINS)[number]) || null}
                onChange={setFormat}
              />
            </div>

            <a
              href="/library/account"
              className="inline-flex items-center gap-1 whitespace-nowrap text-[11.5px] font-medium text-[#0e7d62] hover:underline"
            >
              <Sparkles className="size-3" />
              نسخهٔ حرفه‌ای
            </a>
            <p className="text-[12px] leading-5 text-[#5f6b7a]">
              پیشنهادهای اختصاصی برای نوشتار کاری، تکالیف دانشگاهی و بیشتر.
            </p>
          </div>

          <Row
            label="قصد"
            hint="آزمایشی: هدف شما از این نوشته چیست؟ این مورد امروز بر پیشنهادها اثری ندارد."
          >
            <Pills options={INTENTS} value={intent as (typeof INTENTS)[number] | null} onChange={handleIntent} />
          </Row>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <button
            type="button"
            onClick={() => handleShowOnNew(!showOnNew)}
            className="flex items-center gap-2 text-[12.5px] text-[#3f4a57]"
            aria-pressed={showOnNew}
          >
            <span
              className={cn(
                'flex size-[15px] items-center justify-center rounded-[2px] border transition',
                showOnNew ? 'border-[#0e7d62] bg-[#0e7d62] text-white' : 'border-[#b9c1cc] bg-white',
              )}
            >
              {showOnNew && <Check className="size-[11px]" strokeWidth={3} />}
            </span>
            نمایش اهداف هنگام ساخت سند جدید
          </button>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                setAudience(DEFAULTS.audience)
                setTone(DEFAULTS.tone)
                setFormat(DEFAULTS.format)
                setIntent(null)
              }}
              className="text-[12.5px] text-[#3f4a57] transition hover:text-q-ink"
            >
              بازنشانی به پیش‌فرض‌ها
            </button>

            <button
              type="button"
              onClick={handleDone}
              disabled={busy}
              className="h-8 rounded-[3px] bg-[#0e7d62] px-4 text-[12.5px] font-semibold text-white transition hover:bg-[#0b6a53] disabled:opacity-70"
            >
              {busy ? 'در حال ذخیره…' : 'پایان'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** خلاصهٔ اهداف برای نمایش در پنل. */
export function goalsSummary(goals: DocumentGoals): string {
  const parts = [goals.audience, goals.tone, goals.format].filter((item): item is string => Boolean(item))
  return parts.length > 0 ? parts.join(' · ') : 'اهدافی تعیین نشده است'
}
