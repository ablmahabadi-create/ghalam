'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { getAllowedAdminPages } from '@/lib/admin-nav'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { cn } from '@/lib/utils'

/** جست‌وجوی صفحات مجاز پنل مدیریت. */
export function AdminPageSearch() {
  const { hasPermission } = useAuth()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const pages = useMemo(() => getAllowedAdminPages(hasPermission), [hasPermission])
  const filtered = useMemo(() => {
    const q = query.trim()
    if (!q) return pages
    return pages.filter(
      (page) =>
        page.title.includes(q) || (page.group?.includes(q) ?? false),
    )
  }, [pages, query])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handleShortcut)
    return () => document.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => inputRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }
    setQuery('')
  }, [open])

  function navigate(path: string) {
    setOpen(false)
    router.push(path)
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label="جست‌وجوی صفحات مجاز"
        title="جست‌وجو (Ctrl+K)"
      >
        <Search className="h-4 w-4" />
      </Button>
      {open && (
        <Modal title="جست‌وجوی صفحات" onClose={() => setOpen(false)}>
          <div className="space-y-3">
            <Input
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="نام صفحه یا گروه…"
              aria-label="جست‌وجوی صفحات مجاز"
            />
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                  صفحه‌ای یافت نشد.
                </p>
              ) : (
                filtered.map((page) => (
                  <button
                    key={page.path}
                    type="button"
                    onClick={() => navigate(page.path)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-lg px-3 py-2 text-start text-sm transition-colors hover:bg-muted',
                    )}
                  >
                    <span className="font-medium text-foreground">{page.title}</span>
                    {page.group && (
                      <span className="text-xs text-muted-foreground">{page.group}</span>
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
