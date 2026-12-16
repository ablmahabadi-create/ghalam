'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  ChevronLeft,
  ClipboardPaste,
  Copy,
  CreditCard,
  Download,
  FileDown,
  Gem,
  History,
  Home,
  Languages,
  LifeBuoy,
  LogOut,
  MessageSquare,
  Plus,
  Printer,
  Redo2,
  Scissors,
  Settings,
  SquareDashedMousePointer,
  Undo2,
  Upload,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { FilePickOverlay } from '@/components/docs/file-pick-button'
import { pickFile } from '@/components/docs/use-document-creation'

function Row({
  icon,
  label,
  hint,
  chevron,
  tone,
  onClick,
  href,
}: {
  icon: ReactNode
  label: string
  hint?: string
  chevron?: boolean
  tone?: 'default' | 'danger'
  onClick?: () => void
  href?: string
}) {
  const className = cn(
    'flex h-9 w-full items-center gap-2.5 rounded-[4px] px-2.5 text-start text-[13px] transition',
    tone === 'danger'
      ? 'text-[var(--q-correctness)] hover:bg-[var(--q-correctness-soft)]'
      : 'text-[#3f4a57] hover:bg-q-hover',
  )

  const content = (
    <>
      <span className="shrink-0 text-[#5a6572]">{icon}</span>
      <span className="truncate">{label}</span>
      {hint && <span className="ms-auto shrink-0 text-[10.5px] text-q-faint" dir="ltr">{hint}</span>}
      {chevron && <ChevronLeft className="ms-auto size-3.5 shrink-0 text-q-faint" />}
    </>
  )

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  )
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pt-1">
      <p className="px-2.5 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-q-faint">
        {label}
      </p>
      {children}
    </div>
  )
}

/**
 * کشوی منوی سند، قرینهٔ منوی گرامرلی:
 * بخش‌های سند، ویرایش، حساب و پشتیبانی.
 */
export function EditorDrawer({
  open,
  onClose,
  documentId,
  title,
  book = false,
  onCreate,
  creating,
  uploading,
  onUpload,
  onDownload,
  onPrint,
  onOpenVersions,
  onDelete,
  fontSize,
  onFontSizeChange,
  onUndo,
  onRedo,
  onSelectAll,
  onCut,
  onCopy,
  onPaste,
}: {
  open: boolean
  onClose: () => void
  documentId: string
  title: string
  book?: boolean
  onCreate: () => void
  creating: boolean
  uploading: boolean
  onUpload: (file: File) => void
  onDownload: () => void
  onPrint: () => void
  onOpenVersions: () => void
  onDelete: () => void
  fontSize: 'sm' | 'md' | 'lg'
  onFontSizeChange: (size: 'sm' | 'md' | 'lg') => void
  onUndo: () => void
  onRedo: () => void
  onSelectAll: () => void
  onCut: () => void
  onCopy: () => void
  onPaste: () => void
}) {
  const { user, logout } = useAuth()
  const [settingsOpen, setSettingsOpen] = useState(false)

  if (!open) return null

  const initials = user?.fullName?.trim().charAt(0) ?? 'ق'
  const uploadAccept = book ? '.docx' : '.docx,.txt'

  return (
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} aria-hidden="true" />

      <aside className="absolute inset-y-0 start-0 flex w-[286px] flex-col bg-q-surface shadow-2xl">
        <div className="flex h-12 shrink-0 items-center border-b border-q-line px-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 items-center gap-2 rounded-[4px] px-2 text-[13px] text-[#3f4a57] transition hover:bg-q-hover"
          >
            <X className="size-4 text-[#5a6572]" />
            بستن
          </button>
        </div>

        <div className="q-scroll min-h-0 flex-1 overflow-y-auto pb-8">
          <div className="px-2 pt-1">
            <Row icon={<Home className="size-4" />} label="میزکار قلم آخر" href="/library" />
          </div>

          <div className="mx-2 my-1.5 h-px bg-q-line" />

          <Section label={book ? 'کتاب' : 'سند'}>
            <div className="px-2">
              {!book && <Row
                icon={<Plus className="size-4" />}
                label={creating ? 'در حال ساخت…' : 'سند جدید'}
                onClick={() => {
                  onClose()
                  onCreate()
                }}
              />}
              <span className="relative block">
                <Row
                  icon={<Upload className="size-4" />}
                  label={uploading ? 'در حال بارگذاری…' : 'آپلود فایل'}
                  hint={uploadAccept}
                  onClick={() => {
                    // پنجره پیش از بستن کشو باز می‌شود؛ حذف دکمهٔ لمس‌شده در همان
                    // اشاره، در موبایل باز شدن انتخاب‌گر فایل را لغو می‌کند.
                    pickFile(uploadAccept, (file) => onUpload(file))
                    onClose()
                  }}
                />
                {!uploading && (
                  <FilePickOverlay
                    accept={uploadAccept}
                    onPick={(file) => {
                      onClose()
                      onUpload(file)
                    }}
                  />
                )}
              </span>
              <Row
                icon={<Download className="size-4" />}
                label={book ? 'دانلود کتاب' : 'دانلود'}
                hint="docx."
                onClick={() => {
                  onClose()
                  onDownload()
                }}
              />
              <Row
                icon={<Printer className="size-4" />}
                label="چاپ"
                hint="Ctrl+P"
                onClick={() => {
                  onClose()
                  onPrint()
                }}
              />
              <Row
                icon={<History className="size-4" />}
                label="تاریخچهٔ نسخه‌ها"
                onClick={() => {
                  onClose()
                  onOpenVersions()
                }}
              />
            </div>
          </Section>

          <div className="mx-2 my-1.5 h-px bg-q-line" />

          <Section label="ویرایش">
            <div className="px-2">
              <Row
                icon={<Undo2 className="size-4" />}
                label="واگرد"
                hint="Ctrl+Z"
                onClick={() => {
                  onClose()
                  onUndo()
                }}
              />
              <Row
                icon={<Redo2 className="size-4" />}
                label="ازنو"
                hint="Ctrl+Y"
                onClick={() => {
                  onClose()
                  onRedo()
                }}
              />
              <Row
                icon={<Scissors className="size-4" />}
                label="برش"
                hint="Ctrl+X"
                onClick={() => {
                  onClose()
                  onCut()
                }}
              />
              <Row
                icon={<Copy className="size-4" />}
                label="رونوشت"
                hint="Ctrl+C"
                onClick={() => {
                  onClose()
                  onCopy()
                }}
              />
              <Row
                icon={<ClipboardPaste className="size-4" />}
                label="چسباندن"
                hint="Ctrl+V"
                onClick={() => {
                  onClose()
                  onPaste()
                }}
              />
              <Row
                icon={<SquareDashedMousePointer className="size-4" />}
                label="انتخاب همه"
                hint="Ctrl+A"
                onClick={() => {
                  onClose()
                  onSelectAll()
                }}
              />
            </div>
          </Section>

          <div className="px-2 pt-1">
            <Row
              icon={<Settings className="size-4" />}
              label="تنظیمات ویرایشگر"
              onClick={() => setSettingsOpen((value) => !value)}
            />
          </div>

          {settingsOpen && (
            <div className="px-4 pb-1 pt-1.5">
              <p className="mb-1.5 text-[10.5px] text-q-faint">اندازهٔ متن ویرایشگر</p>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { value: 'sm' as const, label: 'کوچک' },
                  { value: 'md' as const, label: 'معمولی' },
                  { value: 'lg' as const, label: 'بزرگ' },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onFontSizeChange(option.value)}
                    className={cn(
                      'h-7 rounded-[4px] border text-[11px] transition',
                      fontSize === option.value
                        ? 'border-q-brand bg-q-brand-soft text-q-brand-ink'
                        : 'border-q-line text-q-soft hover:bg-q-hover',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mx-2 my-1.5 h-px bg-q-line" />

          <Section label="حساب">
            <div className="mx-2 flex items-center gap-2.5 rounded-[4px] px-2 py-2">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#dfe7f7] text-[12px] font-bold text-[#2f4f8f]">
                {initials}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[12.5px] font-semibold text-q-ink">
                    {user?.fullName ?? 'کاربر'}
                  </span>
                  <span className="rounded-[3px] border border-q-line px-1 py-px text-[9px] text-q-soft">
                    رایگان
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[10.5px] text-q-faint" dir="ltr">
                  {user?.email ?? '—'}
                </span>
              </span>
            </div>

            <div className="px-2">
              <Row icon={<Gem className="size-4 text-[#7c5cff]" />} label="ارتقا به نسخهٔ حرفه‌ای" href="/library/account" />
              <Row icon={<Languages className="size-4" />} label="زبان ترجیحی" hint="فارسی" chevron />
              <Row icon={<CreditCard className="size-4" />} label="اشتراک" chevron />
              <Row
                icon={<LogOut className="size-4" />}
                label="خروج از حساب"
                onClick={() => void logout()}
              />
            </div>
          </Section>

          <div className="mx-2 my-1.5 h-px bg-q-line" />

          <Section label="پشتیبانی">
            <div className="px-2">
              <Row icon={<LifeBuoy className="size-4" />} label="تازه‌ها" />
              <Row icon={<MessageSquare className="size-4" />} label="ارسال بازخورد" href="mailto:support@qalamakhar.ir" />
              <Row icon={<FileDown className="size-4" />} label="دریافت گزارش‌ها" />
            </div>
          </Section>

          <div className="px-4 pt-3">
            <p className="text-[11px] leading-6 text-q-soft">حریم خصوصی</p>
            <p className="text-[11px] leading-6 text-q-soft">شرایط استفاده</p>
          </div>

          <p className="px-4 pt-3 text-[10px] text-q-faint">
            {title}
            <span className="mx-1">·</span>
            <span className="font-mono">{documentId.slice(0, 8)}</span>
          </p>
        </div>
      </aside>
    </div>
  )
}
