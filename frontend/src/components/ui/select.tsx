import { forwardRef, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/** سلکت بومی با ظاهر مترونیک (تریگر با آیکون و حلقه فوکوس). */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className={cn('relative', className)}>
      <select
        ref={ref}
        className="h-[2.125rem] w-full cursor-pointer appearance-none rounded-md border border-input bg-background pe-8 ps-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-[3px] focus:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-60"
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  ),
)
Select.displayName = 'Select'
