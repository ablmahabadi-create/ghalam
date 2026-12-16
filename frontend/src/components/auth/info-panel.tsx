import type { ReactNode } from 'react'
import Link from 'next/link'
import { ROUTES } from '@/lib/constants'

interface InfoPanelProps {
  title: string
  description: string
  children?: ReactNode
}

/** پنل اطلاع‌رسانی برای قابلیت‌هایی که در بک‌اند هنوز ارائه نشده‌اند. */
export function InfoPanel({ title, description, children }: InfoPanelProps) {
  return (
    <div className="space-y-5 text-center">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      <Link
        href={ROUTES.login}
        className="inline-flex h-10 w-full items-center justify-center rounded-lg border border-border bg-background text-sm font-medium text-foreground transition hover:bg-muted"
      >
        بازگشت به صفحه ورود
      </Link>
    </div>
  )
}
