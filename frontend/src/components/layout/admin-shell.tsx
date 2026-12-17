'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Bell, LogOut, Menu, User } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { ThemeToggle } from '@/components/theme-toggle'
import { AdminSidebar } from '@/components/layout/admin-sidebar'
import { AdminBreadcrumb } from '@/components/layout/admin-breadcrumb'
import { AdminPageSearch } from '@/components/layout/admin-page-search'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { PERMISSIONS, ROUTES } from '@/lib/constants'

const COLLAPSE_KEY = 'qalam-admin-sidebar-collapsed'

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '؟'
  if (parts.length === 1) return parts[0]!.slice(0, 2)
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`
}

/** نوار بالای پنل مدیریت؛ پیوند بازگشت به پنل سایت برای دارایان مجوز. */
function AdminNavbar({
  onToggleSidebar,
  hasSiteAccess,
}: {
  onToggleSidebar: () => void
  hasSiteAccess: boolean
}) {
  const { user, logout } = useAuth()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const displayName = user?.fullName || user?.username || 'کاربر'

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur md:px-6 transition-colors duration-200">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={onToggleSidebar}
          aria-label="نمایش منو"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <span className="text-sm font-medium text-muted-foreground">
          پنل مدیریت قلم آخر
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        {hasSiteAccess && (
          <Link
            href={ROUTES.siteHome}
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground transition-all duration-200 hover:bg-muted hover:shadow-sm cursor-pointer sm:inline-flex"
          >
            پنل سایت
          </Link>
        )}
        <AdminPageSearch />
        <ThemeToggle />
        <Button variant="ghost" size="icon" aria-label="اعلان‌ها" title="اعلان‌ها">
          <Bell className="h-4 w-4" />
        </Button>

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-all duration-200 hover:bg-muted cursor-pointer"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
              {getInitials(displayName)}
            </span>
            <span className="hidden flex-col items-start leading-tight sm:flex">
              <span className="text-sm font-medium text-foreground">{displayName}</span>
              <span className="text-[11px] text-muted-foreground">
                {user?.roles.join('، ') || 'بدون نقش'}
              </span>
            </span>
          </button>

          {menuOpen && (
            <div className="absolute end-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-lg transition-all duration-200">
              <div className="border-b border-border px-4 py-3">
                <p className="text-sm font-semibold">{displayName}</p>
                <p className="truncate text-xs text-muted-foreground" dir="ltr">
                  {user?.email}
                </p>
              </div>
              <div className="p-1.5">
                <Link
                  href={ROUTES.adminAccount}
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                >
                  <User className="h-4 w-4" />
                  حساب کاربری
                </Link>
                {hasSiteAccess && (
                  <Link
                    href={ROUTES.siteHome}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                  >
                    <span className="flex h-4 w-4 items-center justify-center text-[10px] font-bold text-primary">
                      ق
                    </span>
                    پنل سایت
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    void logout()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive transition-colors hover:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" />
                  خروج از حساب
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

/**
 * پوستهٔ «پنل مدیریت» — کاملاً جدا از پوستهٔ پنل سایت (DocsShell):
 * سایدبار فقط منوهای ناحیهٔ مدیریت را نشان می‌دهد و مسیرهای این ناحیه زیر /admin هستند.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const { hasPermission } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    setCollapsed(localStorage.getItem(COLLAPSE_KEY) === '1')
  }, [])

  function toggleCollapsed(): void {
    setCollapsed((value) => {
      const next = !value
      localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0')
      return next
    })
  }

  const hasSiteAccess = hasPermission(PERMISSIONS.siteAccess)

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* سایدبار دسکتاپ */}
      <aside
        className={cn(
          'fixed inset-y-0 start-0 z-40 hidden border-e border-border bg-background transition-[width] duration-200 md:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <AdminSidebar collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </aside>

      {/* سایدبار موبایل */}
      <div
        className={cn(
          'fixed inset-0 z-40 md:hidden',
          sidebarOpen ? 'pointer-events-auto' : 'pointer-events-none',
        )}
      >
        <div
          className={cn(
            'absolute inset-0 bg-black/40 transition-opacity',
            sidebarOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={() => setSidebarOpen(false)}
        />
        <aside
          className={cn(
            'absolute inset-y-0 start-0 w-72 border-e border-border bg-background shadow-xl transition-transform',
            sidebarOpen ? 'translate-x-0' : 'ltr:-translate-x-full rtl:translate-x-full',
          )}
        >
          <AdminSidebar onNavigate={() => setSidebarOpen(false)} />
        </aside>
      </div>

      <div
        className={cn(
          'flex min-h-screen flex-col transition-[padding] duration-200',
          collapsed ? 'md:ps-[72px]' : 'md:ps-64',
        )}
      >
        <AdminNavbar onToggleSidebar={() => setSidebarOpen(true)} hasSiteAccess={hasSiteAccess} />
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-5 lg:px-6">
          <AdminBreadcrumb />
          {children}
        </main>
      </div>
    </div>
  )
}
