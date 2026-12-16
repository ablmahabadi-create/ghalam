'use client'

import { useCallback, useEffect, useState } from 'react'
import { History, Loader2, RotateCcw } from 'lucide-react'
import { QDialog, qBtn } from '@/components/docs/ui'
import { getVersion, listVersions, restoreVersion } from '@/lib/api/documents'
import { ApiError } from '@/lib/api/client'
import { faNumber, formatDateTime } from '@/lib/documents/format'
import type { DocumentDetail, DocumentVersionDetail, DocumentVersionSummary } from '@/types/document'

/** پنجرهٔ تاریخچهٔ نسخه‌های سند جاری با امکان بازگردانی. */
export function VersionsDialog({
  open,
  documentId,
  onClose,
  onRestore,
  getExpectedContent,
  getExpectedRevision,
  onContentConflict,
  canRestore,
}: {
  open: boolean
  documentId: string
  onClose: () => void
  onRestore: (document: DocumentDetail) => void
  getExpectedContent?: () => string
  getExpectedRevision?: () => string
  onContentConflict?: () => void
  canRestore?: () => boolean
}) {
  const [versions, setVersions] = useState<DocumentVersionSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<DocumentVersionDetail | null>(null)
  const [restoring, setRestoring] = useState(false)

  const load = useCallback(async () => {
    if (!open) return
    setLoading(true)
    try {
      setVersions(await listVersions(documentId))
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت نسخه‌ها ناموفق بود.')
    } finally {
      setLoading(false)
    }
  }, [documentId, open])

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
      const restored = await restoreVersion(preview.documentId, preview.id, getExpectedContent?.(), getExpectedRevision?.())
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

      {getExpectedContent && <p className="mb-3 text-xs text-q-soft">بازگردانی، متن و تنظیمات این بخش را به نسخهٔ انتخاب‌شده برمی‌گرداند. اگر بخش در جای دیگری تغییر کرده باشد، بازگردانی متوقف می‌شود تا ابتدا نسخه‌ها را مقایسه کنید.</p>}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-14 animate-pulse rounded-xl bg-q-hover" />
          ))}
        </div>
      ) : versions.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <History className="size-8 text-q-faint" />
          <p className="mt-3 text-[13px] font-bold text-q-ink">نسخه‌ای ثبت نشده است</p>
          <p className="mt-1 text-[11.5px] text-q-soft">
            با ذخیره‌شدن تغییرها، نسخه‌های تاریخی اینجا فهرست می‌شوند.
          </p>
        </div>
      ) : (
        <ol className="space-y-2">
          {versions.map((version) => {
            const selected = preview?.id === version.id

            return (
              <li key={version.id}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      setPreview(await getVersion(version.documentId, version.id))
                    } catch (cause) {
                      setError(cause instanceof Error ? cause.message : 'دریافت نسخه ناموفق بود.')
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start transition ${
                    selected ? 'border-q-brand bg-q-brand-soft' : 'border-q-line hover:bg-q-canvas'
                  }`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-q-canvas text-[11px] font-bold text-q-brand-ink">
                    v{faNumber(version.versionNumber)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-semibold text-q-ink">
                      {version.changeNote ?? 'ذخیرهٔ خودکار'}
                    </span>
                    <span className="mt-0.5 block text-[10.5px] text-q-soft">
                      {faNumber(version.wordCount)} واژه · {formatDateTime(version.createdAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[10px] text-q-faint">
                    امتیاز {faNumber(version.overallScore)}
                  </span>
                </button>

                {selected && preview && (
                  <div className="q-scroll mt-2 max-h-52 overflow-y-auto rounded-xl border border-q-line bg-q-canvas p-3">
                    <p className="whitespace-pre-wrap text-[12px] leading-7 text-q-ink">
                      {preview.plainText || 'این نسخه متنی ندارد.'}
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
