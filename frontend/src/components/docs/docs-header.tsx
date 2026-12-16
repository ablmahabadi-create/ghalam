'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { SidebarTrigger } from '@/components/docs/docs-shell'

/**
 * سرصفحهٔ صفحات میزکار: در موبایل عنوان و کنش‌ها در بالا و جستجو در ردیف بعد،
 * و در نمایشگرهای بزرگ همه در یک ردیف کنار هم قرار می‌گیرند.
 */
export function DocsHeader({
  title,
  subtitle,
  actions,
  end,
  className,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
  end?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-3 gap-y-3 px-4 pt-5 sm:px-6 sm:pt-6 lg:px-9 lg:pt-8',
        className,
      )}
    >
      <SidebarTrigger />

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[22px] font-extrabold leading-tight tracking-tight text-q-ink sm:text-[26px] lg:text-[29px]">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 truncate text-[11.5px] font-medium leading-5 text-q-faint sm:text-[12px]">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
      )}

      {end && (
        <div className="order-last w-full sm:order-none sm:ms-auto sm:w-auto">{end}</div>
      )}
    </div>
  )
}

/** ورودی جستجوی اسناد با آیکون؛ در موبایل تمام‌عرض. */
export function SearchBox({
  value,
  onChange,
  placeholder = 'جستجو در کتاب‌ها',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className="relative w-full sm:w-[260px] lg:w-[330px]">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-q-faint"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.2-3.2" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-lg border border-[#cfd4dc] bg-q-surface ps-9 pe-3 text-[13px] text-q-ink outline-none transition placeholder:text-q-faint focus:border-q-brand focus:ring-2 focus:ring-q-brand/20 sm:h-9"
      />
    </div>
  )
}
