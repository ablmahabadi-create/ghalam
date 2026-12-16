'use client'

import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

/** حالت خالی با آیکون، توضیح و کنش اختیاری. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-q-line bg-q-surface px-5 py-14 text-center sm:px-8 sm:py-20">
      <span className="flex size-12 items-center justify-center rounded-full bg-q-brand-soft text-q-brand-ink">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-4 text-[15.5px] font-bold text-q-ink sm:text-[16px]">{title}</h3>
      <p className="mt-1.5 max-w-md text-[12.5px] leading-6 text-q-soft sm:max-w-sm">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** کارت اسکلت برای حالت بارگذاری. */
export function CardSkeleton() {
  return (
    <div className="flex h-full min-h-[182px] w-full flex-col rounded-xl border border-q-line bg-q-surface p-3.5">
      <div className="h-4 w-12 animate-pulse rounded-[3px] bg-q-hover" />
      <div className="mt-3 h-3.5 w-2/3 animate-pulse rounded bg-q-hover" />
      <div className="mt-2 h-2.5 w-full animate-pulse rounded bg-q-hover" />
      <div className="mt-1.5 h-2.5 w-5/6 animate-pulse rounded bg-q-hover" />
      <div className="mt-auto h-2.5 w-1/3 animate-pulse rounded bg-q-hover" />
    </div>
  )
}

/** نوار خطای قابل بستن. */
export function ErrorBanner({ message, onClose }: { message: string; onClose?: () => void }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-[var(--q-correctness-soft)] px-3 py-2.5 text-[12.5px] leading-6 text-[var(--q-correctness)]">
      <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-[var(--q-correctness)]" />
      <p className="flex-1 leading-6">{message}</p>
      {onClose && (
        <button type="button" onClick={onClose} className="text-[11px] underline-offset-2 hover:underline">
          بستن
        </button>
      )}
    </div>
  )
}
