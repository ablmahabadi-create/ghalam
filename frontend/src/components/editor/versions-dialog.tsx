'use client'

import { useCallback, useEffect, useState } from 'react'
import { History, Loader2, RotateCcw } from 'lucide-react'
import { QDialog, qBtn } from '@/components/docs/ui'
import { listChapterRevisions, restoreChapterRevision } from '@/lib/api/books'
import { ApiError } from '@/lib/api/client'
import { countChapterWords, revisionReasonLabel, stripChapterHtml } from '@/lib/editor/chapter-view'
import { faNumber, formatDateTime } from '@/lib/documents/format'
import type { ChapterDetail, ChapterRevision } from '@/types/book'

/** پنجرهٔ تاریخچهٔ نسخه‌های فصل جاری با امکان بازگردانی. */
export function VersionsDialog({
  open,
  bookId,
  chapterId,
  onClose,
  onRestore,
  getExpectedRevision,
  onContentConflict,
  canRestore,
}: {
  open: boolean
  bookId: string
  chapterId: string
  onClose: () => void
  onRestore: (detail: ChapterDetail) => void
  getExpectedRevision?: () => string | null
  onContentConflict?: () => void
  canRestore?: () => boolean
}) {
  const [revisions, setRevisions] = useState<ChapterRevision[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<ChapterRevision | null>(null)
  const [restoring, setRestoring] = useState(false)

  const load = useCallback(async () => {
    if (!open) return
    setLoading(true)
    try {
      setRevisions(await listChapterRevisions(bookId, chapterId))
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت نسخه‌ها ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [bookId, chapterId, open])

  useEffect(() => {
    if (open) {
      setPreview(null)
      void load()
    }
  }, [open, load])

  async function handleRestore(): Promise<void> {
    if (!preview) return
    if (canRestore && !canRestore()) {
      setError('متن این زبانه تغییر کرده است. پنجره را ببندید، تغییرها را ذخیره کنید و دوباره تلاش کنید.')
      return
    }
    setRestoring(true)
    try {
      const restored = await restoreChapterRevision(bookId, chapterId, preview.id, getExpectedRevision?.() ?? null)
      onRestore(restored)
      onClose()
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409 && onContentConflict) {
        onContentConflict()
        onClose()
      } else {
        setError(cause instanceof Error ? cause.message : 'بازگردانی ناموفق بود.')
      }
    } finally {
      setRestoring(false)
    }
  }

  return (
    <QDialog
      open={open}
      title="تاریخچهٔ نسخه‌ها"
      description="نسخه‌ای را انتخاب کنید و در صورت نیاز بازگردانید."
      onClose={() => { if (!restoring) onClose() }}
      size="lg"
      footer={
        <>
          <button type="button" className={qBtn.outline} onClick={onClose} disabled={restoring}>
            بستن
          </button>
          <button
            type="button"
            className={qBtn.primary}
            onClick={() => void handleRestore()}
            disabled={restoring || !preview}
          >
            {restoring ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
            بازگردانی نسخهٔ انتخابی
          </button>
        </>
      }
    >
      {error && (
        <p className="mb-3 rounded-lg bg-[var(--q-correctness-soft)] px-2.5 py-2 text-[11.5px] text-[var(--q-correctness)]">
          {error}
        </p>
      )}

      {getExpectedRevision && <p className="mb-3 text-xs text-q-soft">بازگردانی، متن این فصل را به نسخهٔ انتخاب‌شده برمی‌گرداند. اگر فصل در جای دیگری تغییر کرده باشد، بازگردانی متوقف می‌شود تا ابتدا نسخه‌ها را مقایسه کنید.</p>}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-14 animate-pulse rounded-xl bg-q-hover" />
          ))}
        </div>
      ) : revisions.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <History className="size-8 text-q-faint" />
          <p className="mt-3 text-[13px] font-bold text-q-ink">نسخه‌ای ثبت نشده است</p>
          <p className="mt-1 text-[11.5px] text-q-soft">
            با ذخیره‌شدن تغییرها، نسخه‌های تاریخی اینجا فهرست می‌شوند.
          </p>
        </div>
      ) : (
        <ol className="space-y-2">
          {revisions.map((revision, index) => {
            const selected = preview?.id === revision.id
            const plainText = revision.plainText || stripChapterHtml(revision.html)

            return (
              <li key={revision.id}>
                <button
                  type="button"
                  onClick={() => setPreview(revision)}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition ${
                    selected ? 'border-q-brand bg-q-brand-soft' : 'border-q-line hover:bg-q-canvas'
                  }`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-q-canvas text-[11px] font-bold text-q-brand-ink">
                    v{faNumber(revisions.length - index)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-q-ink">
                      {revisionReasonLabel(revision.reason)}
                    </span>
                    <span className="mt-0.5 block text-[10.5px] text-q-soft">
                      {faNumber(countChapterWords(plainText))} واژه · {formatDateTime(revision.createdAt)}
                    </span>
                  </span>
                </button>

                {selected && preview && (
                  <div className="q-scroll mt-2 max-h-52 overflow-y-auto rounded-xl border border-q-line bg-q-canvas p-3">
                    <p className="whitespace-pre-wrap text-[12px] leading-7 text-q-ink">
                      {plainText || 'این نسخه متنی ندارد.'}
                    </p>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </QDialog>
  )
}
