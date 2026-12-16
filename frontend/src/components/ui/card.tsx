import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/** کارت به سبک مترونیک: ستونی، با هدر/بدنه/جدول/فوتر استاندارد. */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card"
      className={cn(
        'flex flex-col items-stretch rounded-xl border border-border bg-card text-card-foreground shadow-xs',
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'flex min-h-14 flex-wrap items-center justify-between gap-2.5 border-b border-border px-5',
        className,
      )}
      {...props}
    />
  )
}

export function CardHeading({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-heading" className={cn('space-y-1', className)} {...props} />
}

export function CardToolbar({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div data-slot="card-toolbar" className={cn('flex items-center gap-2.5', className)} {...props} />
  )
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      data-slot="card-title"
      className={cn('text-base font-semibold leading-none tracking-tight', className)}
      {...props}
    />
  )
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card-description"
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export function CardContent({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-content" className={cn('grow p-5', className)} {...props} />
}

export function CardTable({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-table" className={cn('grid grow', className)} {...props} />
}

export function CardFooter({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('flex min-h-14 items-center border-t border-border px-5', className)}
      {...props}
    />
  )
}
