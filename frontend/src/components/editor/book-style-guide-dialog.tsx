'use client'

import { useEffect, useState } from 'react'
import { QDialog, qBtn } from '@/components/docs/ui'
import { getBookStyleGuide, updateBookStyleGuide } from '@/lib/api/books'
import { ApiError } from '@/lib/api/client'
import type { BookStyleGuide } from '@/lib/proofreading/book-style-guide'

export function BookStyleGuideDialog({ open, bookId, initial, onClose, onSaved }: {
  open: boolean
  bookId: string
  initial: BookStyleGuide
  onClose: () => void
  onSaved: (guide: BookStyleGuide) => void
}) {
  const [guide, setGuide] = useState(initial)
  const [terms, setTerms] = useState(initial.protectedTerms.join('\n'))
  const [busy, setBusy] = useState(false)
  const [conflict, setConflict] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setGuide(initial)
    setTerms(initial.protectedTerms.join('\n'))
    setError(null)
    setConflict(false)
  }, [open, initial])

  async function save() {
    const protectedTerms = terms.split(/\r?\n/).map((term) => term.trim()).filter(Boolean)
    if (protectedTerms.length > 100 || protectedTerms.some((term) => term.length > 100)) {
      setError('حداکثر ۱۰۰ عبارت و برای هر عبارت حداکثر ۱۰۰ نویسه مجاز است.')
      return
    }
    setBusy(true)
    try {
      const saved = await updateBookStyleGuide(bookId, { ...guide, protectedTerms })
      onSaved(saved)
      onClose()
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 409) setConflict(true)
      setError(cause instanceof Error ? cause.message : 'ذخیرهٔ شیوه‌نامه ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  async function reload() {
    setBusy(true)
    try {
      const latest = await getBookStyleGuide(bookId)
      setGuide(latest)
      setTerms(latest.protectedTerms.join('\n'))
      onSaved(latest)
      setConflict(false)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'دریافت شیوه‌نامه ناموفق بود.')
    } finally {
      setBusy(false)
    }
  }

  return <QDialog open={open} title="شیوه‌نامهٔ این کتاب" description="این تنظیمات فقط پیشنهادهای محلی ویرایشگر کتاب را تغییر می‌دهند، نه متن ذخیره‌شده یا خروجی Word را." onClose={() => { if (!busy) onClose() }} size="lg" footer={<>
    <button type="button" className={qBtn.outline} disabled={busy} onClick={onClose}>انصراف</button>
    <button type="button" className={qBtn.primary} disabled={busy || conflict} onClick={() => void save()}>ذخیرهٔ شیوه‌نامه</button>
  </>}>
    <div className="space-y-4 text-sm">
      <label className="flex items-center gap-2"><input type="checkbox" checked={guide.virastarEnabled} onChange={(event) => setGuide({ ...guide, virastarEnabled: event.target.checked })} />پیشنهادهای عمومی نگارشی و نویسه‌ها</label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={guide.compoundsEnabled} onChange={(event) => setGuide({ ...guide, compoundsEnabled: event.target.checked })} />پیشنهادهای واژهٔ مرکب و نیم‌فاصلهٔ واژه‌نامه</label>
      <label className="block">استثناهای این کتاب: واژه‌ها یا عبارت‌هایی که نباید پیشنهاد تغییر برایشان داده شود، هر مورد در یک خط
        <textarea className="mt-2 h-40 w-full rounded border border-q-line bg-q-surface p-2" value={terms} maxLength={10100} onChange={(event) => setTerms(event.target.value)} />
      </label>
      <p className="text-xs text-q-soft">هر موردی که در کارت پیشنهاد روی «این عبارت در این کتاب استثنا شود» بزنید، همین‌جا اضافه می‌شود و با حذف خط، دوباره پیشنهادها برمی‌گردند. فقط عبارت دقیق و مستقل محافظت می‌شود؛ شکل‌های دیگر، پسوندها و فاصله‌های متفاوت خودکار تشخیص داده نمی‌شوند. این فهرست فقط برای همین کتاب است و واژه‌نامهٔ تولید پیشنهاد نیست.</p>
      {error && <p role="alert">{error}</p>}
      {conflict && <div className="space-y-2"><p>شیوه‌نامه در جای دیگری تغییر کرده است. برای جلوگیری از جایگزینی ناخواسته، ابتدا تنظیمات تازه را دریافت کنید. متن تایپ‌شده در این پنجره با این کار پاک می‌شود؛ در صورت نیاز آن را کپی کنید.</p><button type="button" disabled={busy} className={qBtn.outline} onClick={() => void reload()}>دریافت تنظیمات تازه و کنارگذاشتن تغییرات این پنجره</button></div>}
    </div>
  </QDialog>
}
