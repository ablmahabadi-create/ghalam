import { cn } from '@/lib/utils'

/** اسکلتون بارگذاری مترونیک. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} />
}
