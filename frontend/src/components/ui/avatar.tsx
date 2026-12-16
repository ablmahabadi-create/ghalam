import { cn } from '@/lib/utils'

/** آواتار متنی با حروف اول نام. */
export function Avatar({
  initials,
  className,
}: {
  initials: string
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-foreground',
        className,
      )}
    >
      {initials}
    </span>
  )
}
