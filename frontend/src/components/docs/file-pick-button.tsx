'use client'

import type { ChangeEvent, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { expandAccept, pickFile } from '@/features/books/use-book-upload'

function readPicked(event: ChangeEvent<HTMLInputElement>, onPick: (file: File) => void): void {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file) onPick(file)
}

/**
 * لایهٔ نامرئی انتخاب فایل روی یک دکمه.
 * لمس مستقیم روی خودِ input است که پنجرهٔ فایل را در مرورگرهای موبایل باز
 * می‌کند؛ کلیک برنامه‌ای روی input در بعضی WebViewها نادیده گرفته می‌شود.
 */
export function FilePickOverlay({
  accept,
  onPick,
  label = 'انتخاب فایل',
  className,
}: {
  accept: string
  onPick: (file: File) => void
  label?: string
  className?: string
}) {
  return (
    <input
      type="file"
      accept={expandAccept(accept)}
      tabIndex={-1}
      aria-hidden="true"
      aria-label={label}
      onChange={(event) => readPicked(event, onPick)}
      className={cn('absolute inset-0 z-10 size-full cursor-pointer opacity-0', className)}
    />
  )
}

/**
 * دکمهٔ انتخاب فایل: لایهٔ ورودی فایل روی دکمه می‌نشیند و onClick دکمه برای
 * صفحه‌کلید و مرورگرهایی که کلیک برنامه‌ای را پشتیبانی می‌کنند می‌ماند.
 */
export function FilePickButton({
  accept,
  onPick,
  disabled,
  className,
  children,
}: {
  accept: string
  onPick: (file: File) => void
  disabled?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        disabled={disabled}
        className={className}
        onClick={() => pickFile(accept, onPick)}
      >
        {children}
      </button>
      {!disabled && <FilePickOverlay accept={accept} onPick={onPick} />}
    </span>
  )
}
