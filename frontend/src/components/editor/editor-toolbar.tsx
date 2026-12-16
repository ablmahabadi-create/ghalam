'use client'

import { useState } from 'react'
import type { Editor } from '@tiptap/react'
import type { ReactNode } from 'react'
import {
  Bold,
  ChevronUp,
  Eraser,
  Heading1,
  Heading2,
  Italic,
  Link2,
  List,
  Underline,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { faNumber } from '@/lib/documents/format'

function ToolButton({
  active,
  label,
  disabled,
  onClick,
  children,
}: {
  active?: boolean
  label: string
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        'inline-flex size-8 sm:size-7 items-center justify-center rounded-[3px] text-[13px] font-semibold transition touch-manipulation',
        active ? 'bg-q-brand-soft text-q-brand-ink' : 'text-[#5a6572] hover:bg-q-hover hover:text-q-ink',
        disabled && 'cursor-not-allowed opacity-40',
      )}
    >
      {children}
    </button>
  )
}

/** نوار ابزار پایین ویرایشگر، هم‌چیدمان نوار گرامرلی با شمارندهٔ واژه در انتها. */
export function EditorToolbar({
  editor,
  words,
  readingMinutes,
}: {
  editor: Editor | null
  words: number
  readingMinutes: number
}) {
  const canEdit = Boolean(editor)
  const [statsOpen, setStatsOpen] = useState(false)

  function setLink(): void {
    if (!editor) return

    const previous = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('نشانی پیوند را وارد کنید', previous ?? 'https://')
    if (url === null) return

    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }

    const href = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
  }

  return (
    <div className="q-no-print relative flex h-12 shrink-0 items-center gap-1 border-t border-q-line bg-q-surface px-2 sm:px-3">
      <div className="pointer-events-none absolute inset-y-0 start-0 z-10 w-6 bg-gradient-to-r from-q-surface to-transparent sm:hidden" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-y-0 end-0 z-10 w-8 bg-gradient-to-l from-q-surface to-transparent sm:hidden" aria-hidden="true" />
      <div className="q-no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto scroll-smooth snap-x snap-mandatory touch-pan-x px-1">
      <ToolButton label="درشت" active={editor?.isActive('bold')} disabled={!canEdit} onClick={() => editor?.chain().focus().toggleBold().run()}>
        <Bold className="size-[15px]" />
      </ToolButton>
      <ToolButton label="کج" active={editor?.isActive('italic')} disabled={!canEdit} onClick={() => editor?.chain().focus().toggleItalic().run()}>
        <Italic className="size-[15px]" />
      </ToolButton>
      <ToolButton label="زیرخط" active={editor?.isActive('underline')} disabled={!canEdit} onClick={() => editor?.chain().focus().toggleUnderline().run()}>
        <Underline className="size-[15px]" />
      </ToolButton>

      <span className="mx-1.5 h-4 w-px bg-q-line" aria-hidden="true" />

      <ToolButton
        label="عنوان یک"
        active={editor?.isActive('heading', { level: 1 })}
        disabled={!canEdit}
        onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
      >
        <Heading1 className="size-[15px]" />
      </ToolButton>
      <ToolButton
        label="عنوان دو"
        active={editor?.isActive('heading', { level: 2 })}
        disabled={!canEdit}
        onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className="size-[15px]" />
      </ToolButton>

      <span className="mx-1.5 h-4 w-px bg-q-line" aria-hidden="true" />

      <ToolButton label="پیوند" active={editor?.isActive('link')} disabled={!canEdit} onClick={setLink}>
        <Link2 className="size-[15px]" />
      </ToolButton>
      <ToolButton label="فهرست نشانه‌دار" active={editor?.isActive('bulletList')} disabled={!canEdit} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
        <List className="size-[15px]" />
      </ToolButton>
      <ToolButton
        label="حذف قالب‌بندی"
        disabled={!canEdit}
        onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
      >
        <Eraser className="size-[15px]" />
      </ToolButton>

      </div>

      <div className="relative ms-1 shrink-0">
        <button
          type="button"
          onClick={() => setStatsOpen((value) => !value)}
          className="inline-flex h-7 items-center gap-1 rounded-[4px] px-2 text-[11.5px] text-q-soft transition hover:bg-q-hover hover:text-q-ink"
          aria-expanded={statsOpen}
        >
          <span className="tabular-nums">{faNumber(words)} واژه</span>
          <ChevronUp className={cn('size-3.5 transition', statsOpen && 'rotate-180')} />
        </button>

        {statsOpen && (
          <div className="absolute bottom-8 end-0 z-30 w-44 rounded-[6px] border border-q-line bg-q-surface p-2 text-[11px] text-q-soft shadow-q-md">
            <div className="flex items-center justify-between py-0.5">
              <span>واژه‌ها</span>
              <span className="tabular-nums text-q-ink">{faNumber(words)}</span>
            </div>
            <div className="flex items-center justify-between py-0.5">
              <span>زمان مطالعه</span>
              <span className="tabular-nums text-q-ink">{faNumber(readingMinutes)} دقیقه</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
