'use client'

import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { apiGet } from '@/lib/api/client'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

interface Health {
  database: string
  fileStorage: string
  processingQueue: string
  version: string
}

export default function AdminSystemHealthPage() {
  const [health, setHealth] = useState<Health | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      try {
        const data = await apiGet<Health>('/api/admin/system-health')
        if (!cancelled) setHealth(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'بارگذاری سلامت سرویس ناموفق بود')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  return (
    <div>
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="relative flex items-center gap-3">
          <div className="space-y-0.5">
            <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">سلامت سرویس</h1>
            <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Link href="/admin" className="transition-colors hover:text-primary">داشبورد</Link>
              <ChevronLeft className="size-3" />
              <span>سلامت سرویس</span>
            </nav>
          </div>
        </div>
      </header>

      {isLoading && <Spinner />}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {health && (
        <Card>
          <CardHeader><h2 className="text-base font-semibold">وضعیت</h2></CardHeader>
          <CardContent className="grid gap-2 text-sm">
            <div><span className="text-muted-foreground">بانک: </span>{health.database}</div>
            <div><span className="text-muted-foreground">فضای فایل: </span>{health.fileStorage}</div>
            <div><span className="text-muted-foreground">صف پردازش: </span>{health.processingQueue}</div>
            <div><span className="text-muted-foreground">نسخه: </span>{health.version}</div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}