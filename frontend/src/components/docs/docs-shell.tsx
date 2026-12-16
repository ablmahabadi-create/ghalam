'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BookOpen,
  CircleUser,
  Download,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { PERMISSIONS, ROUTES } from '@/lib/constants'

const NAV_ITEMS = [
  { href: '/library', label: 'کتاب‌ها', shortLabel: 'کتاب‌ها', icon: BookOpen, exact: true },
  { href: '/library/trash', label: 'سطل زباله', shortLabel: 'سطل زباله', icon: Trash2, exact: false },
  {
    href: '/library/account',
    label: 'حساب کاربری',
    shortLabel: 'حساب',
    icon: CircleUser,
    exact: false,
  },
] as const

interface DocsShellContextValue {
  openSidebar: () => void
}

const DocsShellContext = createContext<DocsShellContextValue | null>(null)

/** دسترسی به کنترل کشوی سایدبار در موبایل. */
export function useDocsShell(): DocsShellContextValue {
  const context = useContext(DocsShellContext)
  return context ?? { openSidebar: () => undefined }
}

function isActive(pathname: string, href: string, exact: boolean): boolean {
  if (exact) return pathname === href
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** برند قلم آخر، مشترک میان نوار بالا و کشوی موبایل. */
function Brand({ withBadge = true }: { withBadge?: boolean }) {
  return (
    <Link href="/library" className="flex min-w-0 items-center gap-2.5">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-q-brand text-[12px] font-extrabold leading-none text-white">
        ق
      </span>
      <span className="truncate text-[15px] font-extrabold tracking-tight text-q-ink">قلم آخر</span>
      {withBadge && (
        <span className="hidden shrink-0 rounded-md border border-q-line px-1.5 py-[1px] text-[10px] font-medium leading-4 text-q-soft sm:inline-block">
          رایگان
        </span>
      )}
    </Link>
  )
}

/** نوار بالای سراسری، قرینهٔ نوار گرامرلی: برند در راست، ارتقا در چپ. */
function TopBar() {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-q-line bg-q-surface px-4 sm:px-6 lg:h-12 lg:px-5">
      <Brand />

      <Link
        href="/library/account"
        aria-label="ارتقا به نسخهٔ حرفه‌ای"
        className="ms-auto inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#15181e] px-3 text-[11.5px] font-semibold leading-none text-white transition hover:bg-[#2a2f39] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-q-brand focus-visible:ring-offset-2"
      >
        <Sparkles className="size-3.5 shrink-0" />
        <span className="hidden sm:inline">ارتقا به نسخهٔ حرفه‌ای</span>
        <span className="sm:hidden">ارتقا</span>
      </Link>
    </header>
  )
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() ?? '/library'
  const { user, logout, hasPermission } = useAuth()

  const initials = user?.fullName?.trim().charAt(0) ?? 'ق'

  return (
    <div className="flex h-full flex-col px-2.5 pb-3 pt-3">
      <nav aria-label="بخش‌های میزکار" className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href, item.exact)
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex h-10 items-center gap-2.5 rounded-lg px-3 text-[13px] transition',
                active
                  ? 'bg-q-hover font-semibold text-q-ink'
                  : 'text-[#3f4a57] hover:bg-q-hover hover:text-q-ink',
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-y-2.5 start-0 w-[2.5px] rounded-full bg-q-brand"
                />
              )}
              <Icon className={cn('size-4 shrink-0', active ? 'text-q-ink' : 'text-[#5a6572]')} />
              <span className="truncate">{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto space-y-1 border-t border-q-line pt-3">
        <div className="rounded-xl border border-q-line/70 bg-q-brand-soft/60 p-3">
          <p className="text-[12.5px] font-bold leading-5 text-[#0a3b2e]">
            نخستین کتاب خود را بارگذاری کنید
          </p>
          <p className="mt-1 text-[11px] leading-4 text-[#0a3b2e]/75">
            فایل Word کتاب را بفرستید تا بخش‌بندی و بررسی شود.
          </p>
          <Link
            href="/library"
            onClick={onNavigate}
            className="mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#0e9f7d] text-[12px] font-semibold text-white transition hover:bg-[#0b8a6c]"
          >
            <Download className="size-3.5" />
            بارگذاری کتاب
          </Link>
        </div>

        <a
          href="mailto:support@qalamakhar.ir"
          className="flex h-10 items-center gap-2.5 rounded-lg px-3 text-[13px] text-[#3f4a57] transition hover:bg-q-hover hover:text-q-ink"
        >
          <LifeBuoy className="size-4 shrink-0 text-[#5a6572]" />
          پشتیبانی
        </a>

        {hasPermission(PERMISSIONS.adminAccess) && (
          <Link
            href={ROUTES.admin}
            onClick={onNavigate}
            className="flex h-10 items-center gap-2.5 rounded-lg px-3 text-[13px] text-[#3f4a57] transition hover:bg-q-hover hover:text-q-ink"
          >
            <LayoutDashboard className="size-4 shrink-0 text-[#5a6572]" />
            پنل مدیریت
          </Link>
        )}

        <button
          type="button"
          onClick={() => void logout()}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start transition hover:bg-q-hover"
        >
          <LogOut className="size-4 shrink-0 text-[#5a6572]" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] leading-5 text-[#3f4a57]">خروج</span>
            <span className="block truncate text-[10.5px] leading-4 text-q-faint" dir="ltr">
              {user?.email ?? '—'}
            </span>
          </span>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-q-brand-soft text-[10px] font-bold text-q-brand-ink">
            {initials}
          </span>
        </button>
      </div>
    </div>
  )
}

/** نوار زبانهٔ پایین صفحه برای موبایل. */
function BottomNav() {
  const pathname = usePathname() ?? '/library'

  return (
    <nav
      aria-label="ناوبری اصلی موبایل"
      className="q-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-q-line bg-q-surface/95 backdrop-blur lg:hidden"
    >
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 start-0 z-10 w-5 bg-gradient-to-r from-q-surface/95 to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-y-0 end-0 z-10 w-5 bg-gradient-to-l from-q-surface/95 to-transparent" aria-hidden="true" />
        <ul className="grid min-w-0 grid-cols-3 items-stretch px-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href, item.exact)
            const Icon = item.icon

            return (
              <li key={item.href} className="snap-start shrink-0 sm:shrink">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-16 min-w-[72px] flex-col items-center justify-center gap-1 px-2 text-[10.5px] font-semibold transition touch-manipulation',
                    active ? 'text-q-brand-ink' : 'text-q-faint hover:text-q-ink',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-8 w-14 items-center justify-center rounded-full transition',
                      active && 'bg-q-brand-soft',
                    )}
                  >
                    <Icon className="size-[20px]" />
                  </span>
                  <span className="max-w-full truncate px-1">{item.shortLabel}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}

/**
 * پوستهٔ میزکار اسناد به سبک گرامرلی: نوار بالای سراسری، سایدبار باریک راست
 * (در RTL) و محتوای سفید. در موبایل سایدبار به کشو تبدیل و نوار پایین اضافه می‌شود.
 */
export function DocsShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <DocsShellContext.Provider value={{ openSidebar: () => setMobileOpen(true) }}>
      <div className="min-h-dvh bg-q-surface">
        <TopBar />

        <div className="flex min-h-[calc(100dvh-56px)]">
          <aside className="sticky top-14 hidden h-[calc(100dvh-56px)] w-[212px] shrink-0 border-e border-q-line lg:block">
            <SidebarContent />
          </aside>

          {mobileOpen && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <div
                className="absolute inset-0 bg-black/45"
                onClick={() => setMobileOpen(false)}
                aria-hidden="true"
              />
              <aside className="absolute inset-y-0 start-0 flex w-[280px] max-w-[85vw] flex-col bg-q-surface shadow-2xl">
                <div className="flex h-14 items-center justify-between border-b border-q-line px-3">
                  <Brand withBadge={false} />
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex size-8 items-center justify-center rounded-lg text-q-soft transition hover:bg-q-hover hover:text-q-ink"
                    aria-label="بستن منو"
                  >
                    <X className="size-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto q-scroll">
                  <SidebarContent onNavigate={() => setMobileOpen(false)} />
                </div>
              </aside>
            </div>
          )}

          <div className="min-w-0 flex-1 pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-0">{children}</div>
        </div>

        <BottomNav />
      </div>
    </DocsShellContext.Provider>
  )
}

/** دکمهٔ همبرگری برای بازکردن سایدبار در موبایل. */
export function SidebarTrigger() {
  const { openSidebar } = useDocsShell()

  return (
    <button
      type="button"
      onClick={openSidebar}
      className="-ms-1 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-q-soft transition hover:bg-q-hover hover:text-q-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-q-brand lg:hidden"
      aria-label="منو"
    >
      <Menu className="size-5" />
    </button>
  )
}
