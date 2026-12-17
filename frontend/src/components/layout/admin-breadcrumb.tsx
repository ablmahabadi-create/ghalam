'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { getAdminBreadcrumbs } from '@/lib/admin-nav'
import { cn } from '@/lib/utils'

/** مسیر راهنما در پنل مدیریت بر اساس مسیر جاری. */
export function AdminBreadcrumb() {
  const pathname = usePathname() ?? '/admin'
  const { hasPermission } = useAuth()
  const crumbs = getAdminBreadcrumbs(pathname, hasPermission)

  return (
    <nav
      aria-label="مسیر راهنما"
      className="mb-4 flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
    >
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1
        return (
          <span key={`${crumb.title}-${index}`} className="flex items-center gap-1">
            {index > 0 && (
              <ChevronLeft className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
            )}
            {crumb.path && !isLast ? (
              <Link
                href={crumb.path}
                className="transition-colors hover:text-foreground"
              >
                {crumb.title}
              </Link>
            ) : (
              <span
                className={cn(
                  isLast ? 'font-medium text-foreground' : 'text-muted-foreground',
                )}
                aria-current={isLast ? 'page' : undefined}
              >
                {crumb.title}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}
