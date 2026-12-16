'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { BOOK_FONTS, fontStack, type StoredFont } from '@/lib/print/fonts'
import type { PageSetup } from '@/lib/print/types'

export const inputClass = 'h-7 w-full rounded-[5px] border border-q-line bg-q-surface px-1.5 text-[11.5px] tabular-nums text-q-ink outline-none transition focus:border-q-brand focus:ring-2 focus:ring-q-brand/15'
export const miniButton = 'inline-flex h-7 items-center justify-center gap-1 rounded-[5px] border border-q-line px-2 text-[11px] text-q-soft transition hover:bg-q-hover hover:text-q-ink'

export function Section({ title, icon, defaultOpen = false, children }: { title: string; icon: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-b border-q-line last:border-b-0">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center gap-2 px-3 py-2.5 text-start transition hover:bg-q-hover/60" aria-expanded={open}>
        <span className="text-q-soft">{icon}</span><span className="text-[12px] font-semibold text-q-ink">{title}</span>
        <ChevronDown className={cn('ms-auto size-3.5 text-q-faint transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="space-y-3 px-3 pb-3.5 pt-0.5">{children}</div>}
    </section>
  )
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1 flex items-baseline justify-between gap-2"><span className="text-[11px] text-q-soft">{label}</span>{hint && <span className="text-[10px] text-q-faint">{hint}</span>}</span>{children}</label>
}

export function NumberField({ label, value, onChange, min = 0, max = 999, step = 0.5, unit }: { label: string; value: number; onChange: (value: number) => void; min?: number; max?: number; step?: number; unit?: string }) {
  const [draft, setDraft] = useState(() => String(value))
  useEffect(() => {
    const parsed = Number(draft.replace(',', '.'))
    if (!Number.isFinite(parsed) || parsed !== value) setDraft(String(value))
  }, [value])
  const commit = (raw: string) => {
    setDraft(raw)
    const parsed = Number(raw.replace(',', '.'))
    if (!Number.isFinite(parsed)) return
    onChange(Math.round(Math.min(max, Math.max(min, parsed)) * 100) / 100)
  }
  return <Field label={label} hint={unit}><div className="relative"><input type="number" inputMode="decimal" value={draft} step={step} min={min} max={max} onChange={(event) => commit(event.target.value)} onBlur={() => setDraft(String(value))} className={cn(inputClass, unit && 'pe-7')} aria-label={label} />{unit && <span className="pointer-events-none absolute inset-y-0 end-1.5 flex items-center text-[10px] text-q-faint">{unit}</span>}</div></Field>
}

export function Select<T extends string>({ value, options, onChange, ariaLabel }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; ariaLabel?: string }) {
  return <select value={value} onChange={(event) => onChange(event.target.value as T)} className={cn(inputClass, 'cursor-pointer')} aria-label={ariaLabel}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  return <div className="flex rounded-[5px] border border-q-line p-0.5">{options.map((option) => <button key={option.value} type="button" onClick={() => onChange(option.value)} aria-pressed={value === option.value} className={cn('h-6 flex-1 rounded-[4px] text-[10.5px] transition', value === option.value ? 'bg-q-brand-soft font-semibold text-q-brand-ink' : 'text-q-soft hover:bg-q-hover')}>{option.label}</button>)}</div>
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center justify-between gap-2 text-[11px] text-q-soft"><span>{label}</span><span className={cn('relative h-4 w-7 shrink-0 rounded-full transition', checked ? 'bg-q-brand' : 'bg-q-line')}><span className={cn('absolute top-0.5 size-3 rounded-full bg-white shadow-sm transition-all', checked ? 'start-3.5' : 'start-0.5')} /></span></button>
}

export function MarginDiagram({ page }: { page: PageSetup }) {
  const horizontal = page.marginInnerMm + page.marginOuterMm
  const vertical = page.marginTopMm + page.marginBottomMm
  const leftPad = Math.min(38, (page.marginOuterMm / Math.max(horizontal, 1)) * 34)
  const rightPad = Math.min(38, (page.marginInnerMm / Math.max(horizontal, 1)) * 34)
  const topPad = Math.min(30, (page.marginTopMm / Math.max(vertical, 1)) * 26)
  const bottomPad = Math.min(30, (page.marginBottomMm / Math.max(vertical, 1)) * 26)
  return <div className="flex items-center gap-3 rounded-[6px] border border-q-line bg-q-hover/40 p-2"><div className="relative h-[86px] shrink-0 rounded-[2px] border border-q-line bg-q-surface" style={{ width: 62 }}><div className="absolute rounded-[1px] border border-dashed border-q-brand/60 bg-q-brand/5" style={{ top: topPad, bottom: bottomPad, left: leftPad, right: rightPad }} /></div><div className="min-w-0 space-y-0.5 text-[10px] leading-4 text-q-soft"><p className="tabular-nums">متن: {(page.widthMm - horizontal).toFixed(0)} × {(page.heightMm - vertical).toFixed(0)} mm</p><p className="text-q-faint">خط‌چین، کادر متن است؛ عطف در سمت راست صفحه‌های فرد.</p></div></div>
}

export function FontSelect({ label, value, customFonts, onChange }: { label: string; value: string; customFonts: StoredFont[]; onChange: (value: string) => void }) {
  const options = [...BOOK_FONTS.map((font) => ({ value: font.stack, label: font.label })), ...customFonts.map((font) => ({ value: fontStack(font.family), label: `${font.label} (سفارشی)` }))]
  const known = options.some((option) => option.value === value)
  return <Field label={label}><Select value={value} onChange={onChange} ariaLabel={label} options={known ? options : [{ value, label: 'فونت انتخابی' }, ...options]} /></Field>
}
