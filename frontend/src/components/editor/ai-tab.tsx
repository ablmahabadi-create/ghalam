'use client'

import { useState } from 'react'
import { Check, Copy, Loader2, Sparkles, Wand2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ConfirmDialog, qBtn } from '@/components/docs/ui'
import { rewriteDocument } from '@/lib/api/documents'
import { faNumber } from '@/lib/documents/format'
import type { RewriteMode, RewriteResult } from '@/types/document'

const MODES: { value: RewriteMode; label: string; hint: string }[] = [
  { value: 'improve', label: 'بهبود روانی', hint: 'اصلاح خطاها و شکستن جمله‌های بلند' },
  { value: 'formal', label: 'رسمی‌سازی', hint: 'جایگزینی واژه‌های محاوره‌ای' },
  { value: 'concise', label: 'فشرده‌سازی', hint: 'حذف واژه‌ها و عبارت‌های زائد' },
  { value: 'summarize', label: 'خلاصه‌سازی', hint: 'گزیدهٔ جمله‌های کلیدی متن' },
]

/** تب «نگارش با هوش مصنوعی»: بازنویسی قاعده‌محور با امکان اتصال به LLM. */
export function AiTab({
  documentId,
  onApply,
}: {
  documentId: string
  onApply: (text: string) => Promise<void>
}) {
  const [mode, setMode] = useState<RewriteMode>('improve')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<RewriteResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [applying, setApplying] = useState(false)

  async function run(): Promise<void> {
    setLoading(true)
    setError(null)
    setCopied(false)
    try {
      setResult(await rewriteDocument(documentId, mode))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بازنویسی ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }

  async function apply(): Promise<void> {
    if (!result) return
    setApplying(true)
    try {
      await onApply(result.rewrittenText)
      setConfirmOpen(false)
      setResult(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'اعمال بازنویسی ناموفق بود.')
    } finally {
      setApplying(false)
    }
  }

  async function copy(): Promise<void> {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.rewrittenText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('دسترسی به حافظهٔ موقت ممکن نشد.')
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-q-brand-soft px-3 py-2.5 text-[11.5px] leading-6 text-q-brand-ink">
        <span className="mb-1 flex items-center gap-1.5 font-bold">
          <Sparkles className="size-3.5" />
          بازنویسی هوشمند
        </span>
        متن را در یکی از حالت‌ها بازنویسی کنید؛ نتیجه پیش از اعمال، قابل بررسی است.
      </div>

      <div className="grid grid-cols-2 gap-2">
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setMode(item.value)}
            className={cn(
              'rounded-xl border px-2.5 py-2 text-start transition',
              mode === item.value
                ? 'border-q-brand bg-q-brand-soft'
                : 'border-q-line bg-q-surface hover:bg-q-canvas',
            )}
          >
            <span className="block text-[12px] font-semibold text-q-ink">{item.label}</span>
            <span className="mt-0.5 block text-[10px] leading-4 text-q-soft">{item.hint}</span>
          </button>
        ))}
      </div>

      <button type="button" className={cn(qBtn.primary, 'w-full')} onClick={() => void run()} disabled={loading}>
        {loading ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
        {loading ? 'در حال بازنویسی…' : 'بازنویسی کن'}
      </button>

      {error && (
        <p className="rounded-lg bg-[var(--q-correctness-soft)] px-2.5 py-2 text-[11.5px] leading-6 text-[var(--q-correctness)]">
          {error}
        </p>
      )}

      {result && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11.5px] font-semibold text-q-ink">
              پیش‌نمایش {faNumber(result.appliedChanges)} تغییر
            </p>
            <button
              type="button"
              onClick={() => void copy()}
              className="inline-flex items-center gap-1 text-[10.5px] text-q-soft hover:text-q-ink"
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? 'کپی شد' : 'کپی'}
            </button>
          </div>

          <div className="q-scroll max-h-56 overflow-y-auto rounded-xl border border-q-line bg-q-canvas p-3">
            <p className="whitespace-pre-wrap text-[12px] leading-7 text-q-ink">
              {result.rewrittenText || 'متنی برای بازنویسی پیدا نشد.'}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              className={cn(qBtn.primary, 'flex-1')}
              onClick={() => setConfirmOpen(true)}
              disabled={applying || !result.rewrittenText}
            >
              جایگزینی متن سند
            </button>
            <button type="button" className={qBtn.outline} onClick={() => setResult(null)} disabled={applying}>
              انصراف
            </button>
          </div>

          <p className="text-[10px] leading-5 text-q-faint">{result.note}</p>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="جایگزینی متن سند"
        description="متن فعلی سند با نسخهٔ بازنویسی‌شده جایگزین می‌شود. نسخهٔ فعلی پیش از تغییر در تاریخچه ثبت می‌شود."
        confirmLabel="جایگزین کن"
        busy={applying}
        onConfirm={() => void apply()}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  )
}
