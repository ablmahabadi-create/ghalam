'use client'

import { useCallback, useEffect, useState } from 'react'
import { FileSearch, Info, Loader2, ScanSearch, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { qBtn } from '@/components/docs/ui'
import { getInsights } from '@/lib/api/documents'
import { faNumber } from '@/lib/documents/format'
import type { InsightsResult } from '@/types/document'

function scoreTone(score: number): { color: string; soft: string } {
  if (score < 30) return { color: 'var(--q-engagement)', soft: 'var(--q-engagement-soft)' }
  if (score < 60) return { color: '#d97706', soft: 'rgba(217,119,6,0.12)' }
  return { color: 'var(--q-correctness)', soft: 'var(--q-correctness-soft)' }
}

/** تب «بررسی سرقت ادبی و هوش مصنوعی»: شباهت درون‌کتابخانه‌ای و سنجهٔ آماری متن ماشینی. */
export function InsightsTab({ documentId }: { documentId: string }) {
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState<InsightsResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await getInsights(documentId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'بررسی انجام نشد.')
    } finally {
      setLoading(false)
    }
  }, [documentId])

  useEffect(() => {
    void load()
  }, [load])

  const tone = data ? scoreTone(data.aiDetection.score) : null

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-q-canvas px-3 py-2.5 text-[11px] leading-6 text-q-soft">
        <span className="mb-1 flex items-center gap-1.5 font-bold text-q-ink">
          <ScanSearch className="size-3.5" />
          بررسی خودکار سند
        </span>
        مقایسه با سایر اسناد کتابخانهٔ شما و سنجهٔ آماری نشانه‌های متن ماشینی.
      </div>

      <button type="button" className={cn(qBtn.outline, 'w-full')} onClick={() => void load()} disabled={loading}>
        {loading ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
        {loading ? 'در حال بررسی…' : 'بررسی دوباره'}
      </button>

      {error && (
        <p className="rounded-lg bg-[var(--q-correctness-soft)] px-2.5 py-2 text-[11.5px] leading-6 text-[var(--q-correctness)]">
          {error}
        </p>
      )}

      {data && (
        <>
          <section className="rounded-xl border border-q-line p-3">
            <h4 className="flex items-center gap-1.5 text-[12px] font-bold text-q-ink">
              <FileSearch className="size-3.5 text-q-clarity" />
              شباهت با اسناد شما
            </h4>

            {data.similarity.matches.length === 0 ? (
              <p className="mt-2 text-[11.5px] leading-6 text-q-soft">
                هیچ شباهت معناداری با سایر اسناد کتابخانه پیدا نشد.
              </p>
            ) : (
              <ul className="mt-2 space-y-2">
                {data.similarity.matches.map((match) => (
                  <li key={match.documentId}>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate text-q-ink">{match.title}</span>
                      <span className="tabular-nums text-q-soft">
                        {faNumber(Math.round(match.similarity))}٪
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-q-hover">
                      <div
                        className="h-full rounded-full bg-q-clarity"
                        style={{ width: `${Math.min(100, match.similarity)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-2 flex items-start gap-1 text-[10px] leading-5 text-q-faint">
              <Info className="mt-0.5 size-3 shrink-0" />
              {data.similarity.note}
            </p>
          </section>

          <section className="rounded-xl border border-q-line p-3">
            <h4 className="text-[12px] font-bold text-q-ink">نشانه‌های متن ماشینی</h4>

            <div className="mt-2 flex items-center gap-3">
              <span
                className="flex size-14 shrink-0 items-center justify-center rounded-full text-[18px] font-extrabold tabular-nums"
                style={{ background: tone?.soft, color: tone?.color }}
              >
                {faNumber(data.aiDetection.score)}
              </span>
              <div>
                <p className="text-[12px] font-bold text-q-ink">{data.aiDetection.label}</p>
                <p className="mt-0.5 text-[10.5px] leading-5 text-q-soft">
                  سنجهٔ آماری از ۱۰۰ (بالاتر یعنی نشانه‌های بیشتر)
                </p>
              </div>
            </div>

            {data.aiDetection.factors.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {data.aiDetection.factors.map((factor) => (
                  <li key={factor.key} className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="truncate text-q-soft" title={factor.description}>
                      {factor.label}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-q-ink">
                      {faNumber(factor.value)}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <p className="mt-2 flex items-start gap-1 text-[10px] leading-5 text-q-faint">
              <Info className="mt-0.5 size-3 shrink-0" />
              {data.aiDetection.note}
            </p>
          </section>
        </>
      )}
    </div>
  )
}
