import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap border border-transparent font-medium',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground',
        secondary: 'bg-secondary text-secondary-foreground',
        neutral: 'bg-secondary text-secondary-foreground',
        success: 'bg-success text-white',
        warning: 'bg-warning text-white',
        danger: 'bg-destructive text-destructive-foreground',
        destructive: 'bg-destructive text-destructive-foreground',
        outline: 'border-border bg-transparent text-secondary-foreground',
      },
      appearance: {
        default: '',
        light: '',
        ghost: 'border-transparent bg-transparent px-0',
        outline: 'bg-transparent',
      },
      size: {
        lg: 'h-7 min-w-7 gap-1.5 rounded-md px-2 text-xs',
        md: 'h-6 min-w-6 gap-1.5 rounded-md px-[0.45rem] text-xs',
        sm: 'h-5 min-w-5 gap-1 rounded-sm px-[0.325rem] text-[0.6875rem] leading-3',
      },
    },
    compoundVariants: [
      { variant: 'primary', appearance: 'light', className: 'bg-primary/10 text-primary' },
      {
        variant: 'secondary',
        appearance: 'light',
        className: 'bg-secondary text-secondary-foreground',
      },
      {
        variant: 'neutral',
        appearance: 'light',
        className: 'bg-secondary text-secondary-foreground',
      },
      { variant: 'success', appearance: 'light', className: 'bg-success/10 text-success' },
      { variant: 'warning', appearance: 'light', className: 'bg-warning/10 text-warning' },
      {
        variant: 'danger',
        appearance: 'light',
        className: 'bg-destructive/10 text-destructive',
      },
      {
        variant: 'destructive',
        appearance: 'light',
        className: 'bg-destructive/10 text-destructive',
      },
      { variant: 'primary', appearance: 'ghost', className: 'text-primary' },
      {
        variant: 'secondary',
        appearance: 'ghost',
        className: 'text-secondary-foreground',
      },
      { variant: 'neutral', appearance: 'ghost', className: 'text-muted-foreground' },
      { variant: 'success', appearance: 'ghost', className: 'text-success' },
      { variant: 'warning', appearance: 'ghost', className: 'text-warning' },
      { variant: 'danger', appearance: 'ghost', className: 'text-destructive' },
      { variant: 'destructive', appearance: 'ghost', className: 'text-destructive' },
      { size: 'lg', appearance: 'ghost', className: 'px-0' },
      { size: 'md', appearance: 'ghost', className: 'px-0' },
      { size: 'sm', appearance: 'ghost', className: 'px-0' },
    ],
    defaultVariants: {
      variant: 'primary',
      appearance: 'default',
      size: 'md',
    },
  },
)

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, appearance, size, ...props }: BadgeProps) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, appearance, size }), className)}
      {...props}
    />
  )
}

export function BadgeDot({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      data-slot="badge-dot"
      className={cn('size-1.5 shrink-0 rounded-full bg-current opacity-75', className)}
      {...props}
    />
  )
}

export { badgeVariants }
