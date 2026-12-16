'use client'

import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** کلاس‌های مشترک دکمه‌های میزکار. */
export const qBtn = {
  primary:
    'inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] bg-q-brand px-3 text-[12.5px] font-semibold text-white transition hover:bg-[#0fab86] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15c39a] disabled:cursor-not-allowed disabled:opacity-60',
  outline:
    'inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] border border-[#cfd4dc] bg-q-surface px-3 text-[12.5px] font-medium text-q-ink transition hover:bg-q-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15c39a] disabled:cursor-not-allowed disabled:opacity-60',
  ghost:
    'inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] px-2.5 text-[12.5px] font-medium text-q-soft transition hover:bg-q-hover hover:text-q-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15c39a] disabled:cursor-not-allowed disabled:opacity-60',
  icon: 'inline-flex size-8 items-center justify-center rounded-[4px] text-q-soft transition hover:bg-q-hover hover:text-q-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15c39a]',
  danger:
    'inline-flex h-8 items-center justify-center gap-1.5 rounded-[4px] px-3 text-[12.5px] font-semibold text-[var(--q-correctness)] transition hover:bg-[var(--q-correctness-soft)]',
} as const

/** دیالوگ سبک میزکار با پوشش تیره و بسته‌شدن با Escape. */
export function QDialog({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
}) {
  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const width = size === 'sm' ? 'max-w-md' : size === 'lg' ? 'max-w-3xl' : 'max-w-xl'

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative flex max-h-[86vh] w-full flex-col overflow-hidden rounded-[8px] border border-q-line bg-q-surface shadow-xl',
          width,
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-q-line px-5 py-4">
          <div>
            <h3 className="text-[15px] font-bold text-q-ink">{title}</h3>
            {description && <p className="mt-0.5 text-xs text-q-soft">{description}</p>}
          </div>
          <button type="button" onClick={onClose} className={qBtn.icon} aria-label="بستن">
            <X className="size-4" />
          </button>
        </div>

        <div className="q-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-q-line bg-q-canvas px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/** دیالوگ تأیید عملیات مخرب یا مهم. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  tone = 'danger',
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'brand'
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <QDialog
      open={open}
      title={title}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className={qBtn.outline} onClick={onClose} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={cn(
              qBtn.primary,
              tone === 'danger' && 'bg-[var(--q-correctness)] hover:bg-[var(--q-correctness)]',
            )}
          >
            {busy ? 'در حال انجام…' : confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-7 text-q-soft">{description}</p>
    </QDialog>
  )
}
