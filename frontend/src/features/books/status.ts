import type { BookDocumentStatus } from '@/types/book'

/** برچسب فارسی وضعیت چرخهٔ عمر کتاب. */
export const BOOK_STATUS_LABEL: Record<BookDocumentStatus, string> = {
  Uploaded: 'در صف پردازش',
  Chunking: 'بخش‌بندی',
  Processing: 'پردازش بخش‌ها',
  Ready: 'آماده',
  Failed: 'ناموفق',
}

/** کلاس‌های رنگ وضعیت، هم‌راستا با پالت میزکار. */
export const BOOK_STATUS_TONE: Record<BookDocumentStatus, string> = {
  Uploaded: 'bg-q-clarity-soft text-q-clarity',
  Chunking: 'bg-q-clarity-soft text-q-clarity',
  Processing: 'bg-q-clarity-soft text-q-clarity',
  Ready: 'bg-q-brand-soft text-q-brand-ink',
  Failed: 'bg-q-correctness-soft text-q-correctness',
}

/** آیا کتاب هنوز در حال پردازش است؟ */
export function isBookProcessing(status: BookDocumentStatus): boolean {
  return status === 'Uploaded' || status === 'Chunking' || status === 'Processing'
}
