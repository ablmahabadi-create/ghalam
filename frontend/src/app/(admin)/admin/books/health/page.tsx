'use client'

import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { apiGet } from '@/lib/api/client'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

interface HealthIssue {
  bookId: string
  title: string
  issueType: string
  message: string
}

export default function AdminBooksHealthPage() {
  const [issues, setIssues] = useState<HealthIssue[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      try {
        const data = await apiGet<HealthIssue[]>('/api/admin/books/health')
        if (!cancelled) setIssues(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'بارگذاری گزارش سلامت ناموفق بود')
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
            <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">گزارش سلامت کتاب‌ها</h1>
            <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Link href="/admin" className="transition-colors hover:text-primary">داشبورد</Link>
              <ChevronLeft className="size-3" />
              <span>سلامت کتاب‌ها</span>
            </nav>
          </div>
        </div>
      </header>

      {isLoading && <Spinner />}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {!isLoading && issues.length === 0 && <p className="text-sm text-muted-foreground">مشکلی یافت نشد.</p>}
      <div className="space-y-3">
        {issues.map((issue, idx) => (
          <Card key={idx}>
            <CardHeader><h2 className="text-base font-semibold">{issue.title}</h2></CardHeader>
            <CardContent className="text-sm">
              <div className="text-muted-foreground">{issue.issueType}</div>
              <div>{issue.message}</div>
              <div className="text-xs text-muted-foreground" dir="ltr">{issue.bookId}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}