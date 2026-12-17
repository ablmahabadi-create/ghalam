'use client'

import Link from 'next/link'
import { ChevronLeft, LoaderCircle } from 'lucide-react'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost } from '@/lib/api/client'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface ChapterSummary {
  id: string
  index: number
  title: string
  wordCount: number
  processingStatus: string
  revisionCount: number
  suggestionCount: number
  isReviewed: boolean
}

interface BookDetail {
  id: string
  title: string
  author: string | null
  publisherId: string | null
  ownerUserId: string
  ownerUsername: string | null
  status: string
  totalChunks: number
  processedChunks: number
  errorMessage: string | null
  createdAtUtc: string
  updatedAtUtc: string | null
  isDeleted: boolean
  originalFileName: string | null
  hasOriginalFile: boolean
  chapters: ChapterSummary[]
}

export default function AdminBookDetailPage() {
  const params = useParams<{ id: string }>()
  const id = params.id
  const [book, setBook] = useState<BookDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isRetrying, setIsRetrying] = useState(false)
  const [isTrashing, setIsTrashing] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setIsLoading(true)
      try {
        const data = await apiGet<BookDetail>(`/api/admin/books/${id}`)
        if (!cancelled) setBook(data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'بارگذاری کتاب ناموفق بود')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [id])

  return (
    <div>
      <header className="relative mb-6 overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="relative flex items-center gap-3">
          <div className="space-y-0.5">
            <h1 className="text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">جزئیات کتاب</h1>
            <nav className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Link href="/admin" className="transition-colors hover:text-primary">داشبورد</Link>
              <ChevronLeft className="size-3" />
              <span>کتاب</span>
            </nav>
          </div>
        </div>
      </header>

      {isLoading && <Spinner />}
      {error && <p className="text-sm text-destructive">{error}</p>}
      {book && (
        <div className="space-y-5">
          <Card>
            <CardHeader><h2 className="text-base font-semibold">فراداده</h2></CardHeader>
            <CardContent className="grid gap-2 text-sm">
              <div><span className="text-muted-foreground">عنوان: </span>{book.title}</div>
              <div><span className="text-muted-foreground">نویسنده: </span>{book.author ?? '-'}</div>
              <div><span className="text-muted-foreground">مالک: </span>{book.ownerUsername ?? book.ownerUserId}</div>
              <div><span className="text-muted-foreground">وضعیت: </span><Badge variant="outline">{book.status}</Badge></div>
              {book.isDeleted ? (
                <Button variant="secondary" size="sm" disabled={isTrashing} onClick={async () => {
                  setIsTrashing(true)
                  try {
                    await apiPost(`/api/admin/books/${id}/restore`, {})
                    const data = await apiGet<BookDetail>(`/api/admin/books/${id}`)
                    setBook(data)
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'بازگردانی ناموفق بود')
                  } finally {
                    setIsTrashing(false)
                  }
                }}>
                  بازگردانی از سطل زباله
                </Button>
              ) : (
                <Button variant="danger" size="sm" disabled={isTrashing} onClick={async () => {
                  if (!confirm('کتاب به سطل زباله منتقل شود؟')) return
                  setIsTrashing(true)
                  try {
                    await apiDelete(`/api/admin/books/${id}`)
                    const data = await apiGet<BookDetail>(`/api/admin/books/${id}`)
                    setBook(data)
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'انتقال به سطل زباله ناموفق بود')
                  } finally {
                    setIsTrashing(false)
                  }
                }}>
                  انتقال به سطل زباله
                </Button>
              )}

              {book.status === 'Failed' && (
                <Button variant="secondary" size="sm" disabled={isRetrying} onClick={async () => {
                  setIsRetrying(true)
                  try {
                    await apiPost(`/api/admin/books/${id}/retry-processing`, {})
                    const data = await apiGet<BookDetail>(`/api/admin/books/${id}`)
                    setBook(data)
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'تلاش مجدد ناموفق بود')
                  } finally {
                    setIsRetrying(false)
                  }
                }}>
                  {isRetrying && <LoaderCircle className="size-4 animate-spin" />}
                  تلاش مجدد پردازش
                </Button>
              )}
              <div><span className="text-muted-foreground">پیشرفت: </span>{book.processedChunks}/{book.totalChunks}</div>
              <div><span className="text-muted-foreground">فایل اصلی: </span>{book.hasOriginalFile ? (book.originalFileName ?? 'موجود') : 'مفقود'}</div>
              <div><span className="text-muted-foreground">ایجاد: </span>{new Date(book.createdAtUtc).toLocaleString()}</div>
              {book.errorMessage && <div className="text-destructive">{book.errorMessage}</div>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><h2 className="text-base font-semibold">فصل‌ها ({book.chapters.length})</h2></CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {book.chapters.map((c) => (
                  <li key={c.id} className="rounded-md border border-border px-3 py-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{c.index + 1}. {c.title}</span>
                      <Badge variant="outline">{c.processingStatus}</Badge>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      کلمات: {c.wordCount} · نسخه‌ها: {c.revisionCount} · پیشنهادها: {c.suggestionCount} · {c.isReviewed ? 'بررسی‌شده' : 'بررسی‌نشده'}
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}