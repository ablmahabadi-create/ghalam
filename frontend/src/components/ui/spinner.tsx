import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

/** نشانگر بارگذاری. */
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn('h-5 w-5 animate-spin text-primary', className)} />
}

/** نمایشگر تمام‌صفحه بارگذاری. */
export function FullScreenLoader({ label = 'در حال بارگذاری…' }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-muted-foreground">
      <Spinner className="h-7 w-7" />
      <p className="text-sm">{label}</p>
    </div>
  )
}
