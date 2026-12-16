'use client'

import { cn } from '@/lib/utils'

/** رنگ امتیاز بر پایهٔ کیفیت متن. */
function scoreColor(score: number): string {
  if (score >= 80) return 'var(--q-brand)'
  if (score >= 60) return '#d97706'
  if (score > 0) return 'var(--q-correctness)'
  return 'var(--q-faint)'
}

/** حلقهٔ امتیاز به سبک گرامرلی. */
export function ScoreRing({
  score,
  size = 44,
  stroke = 4,
  className,
  showNumber = true,
}: {
  score: number
  size?: number
  stroke?: number
  className?: string
  showNumber?: boolean
}) {
  const safe = Math.max(0, Math.min(100, Math.round(score)))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - safe / 100)

  return (
    <div
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      title={`امتیاز کلی: ${safe} از ۱۰۰`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--q-line)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={scoreColor(safe)}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 400ms ease' }}
        />
      </svg>
      {showNumber && (
        <span
          className="absolute text-[12px] font-bold tabular-nums"
          style={{ color: scoreColor(safe) }}
        >
          {safe}
        </span>
      )}
    </div>
  )
}

/** نشان امتیاز کوچک برای کارت اسناد. */
export function ScoreBadge({ score }: { score: number }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-q-line bg-q-surface px-2 py-0.5 text-[11px] font-semibold"
      style={{ color: scoreColor(score) }}
      title={`امتیاز کلی: ${score} از ۱۰۰`}
    >
      <span className="size-1.5 rounded-full" style={{ background: scoreColor(score) }} />
      {score > 0 ? score : '—'}
    </span>
  )
}
