'use client'

import { useEffect, useState } from 'react'
import { BookOpen, Check, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { printSettingsToTemplate, templateToPrintSettings } from '@/lib/print/template-converter'
import { deleteCustomTemplate, loadAllTemplates, saveCustomTemplate } from '@/lib/print/template-storage'
import type { BookLanguage, BookSize, BookTemplate, BookType } from '@/lib/print/template-types'
import type { PrintSettings } from '@/lib/print/types'

const selectClass = 'h-8 w-full rounded-[5px] border border-q-line bg-q-surface px-2 text-[11.5px] text-q-ink outline-none transition focus:border-q-brand focus:ring-2 focus:ring-q-brand/15'

export function TemplateSelector({ currentSettings, onApplyTemplate, onSaveAsTemplate }: {
  currentSettings: PrintSettings
  onApplyTemplate: (settings: PrintSettings) => void
  onSaveAsTemplate: (template: BookTemplate) => void
}) {
  const [templates, setTemplates] = useState<BookTemplate[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [language, setLanguage] = useState<BookLanguage>('persian')
  const [bookType, setBookType] = useState<BookType>('research')
  const [bookSize, setBookSize] = useState<BookSize>('raqi')
  const [description, setDescription] = useState('')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => setTemplates(loadAllTemplates()), [])

  const apply = (id: string) => {
    const template = templates.find((item) => item.id === id)
    if (!template) return
    onApplyTemplate(templateToPrintSettings(template))
    setSelectedId(id)
  }

  const save = () => {
    if (!name.trim()) {
      setMessage('نام قالب را وارد کنید.')
      return
    }
    try {
      const template = printSettingsToTemplate(currentSettings, { name: name.trim(), language, bookType, bookSize, description: description.trim() || undefined })
      saveCustomTemplate(template)
      setTemplates(loadAllTemplates())
      setSelectedId(template.id)
      setCreating(false)
      setName('')
      setDescription('')
      setMessage('قالب ذخیره شد.')
      onSaveAsTemplate(template)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'ذخیره قالب انجام نشد.')
    }
  }

  const remove = (template: BookTemplate) => {
    if (template.isBuiltIn) return
    try {
      deleteCustomTemplate(template.id)
      setTemplates(loadAllTemplates())
      if (selectedId === template.id) setSelectedId('')
      setMessage('قالب حذف شد.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'حذف قالب انجام نشد.')
    }
  }

  const builtIns = templates.filter((template) => template.isBuiltIn)
  const custom = templates.filter((template) => !template.isBuiltIn)
  return (
    <section className="border-b border-q-line bg-q-surface p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <label htmlFor="book-template" className="text-[11px] font-semibold text-q-ink"><BookOpen className="mb-0.5 me-1 inline size-3.5" />قالب کتاب</label>
        <button type="button" onClick={() => setCreating((value) => !value)} className="inline-flex items-center gap-1 text-[10.5px] text-q-brand hover:text-q-brand-hover"><Plus className="size-3" />ذخیره قالب فعلی</button>
      </div>
      <div className="relative">
        <select id="book-template" value={selectedId} onChange={(event) => apply(event.target.value)} className={selectClass}>
          <option value="">انتخاب قالب…</option>
          <optgroup label="قالب‌های فارسی">{builtIns.filter((item) => item.language === 'persian').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
          <optgroup label="قالب‌های عربی">{builtIns.filter((item) => item.language === 'arabic').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>
          {custom.length > 0 && <optgroup label="قالب‌های من">{custom.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-q-faint" />
      </div>
      {selectedId && templates.find((item) => item.id === selectedId) && <div className="mt-2 flex items-start gap-2 rounded-[5px] bg-q-brand/5 p-2 text-[10px] text-q-soft"><Check className="size-4 shrink-0 text-q-brand" /><div><strong className="text-q-brand-ink">{templates.find((item) => item.id === selectedId)?.name}</strong><p className="mt-0.5">{templates.find((item) => item.id === selectedId)?.description}</p></div></div>}
      {custom.length > 0 && <ul className="mt-2 space-y-1">{custom.map((template) => <li key={template.id} className="flex items-center gap-2 rounded border border-q-line px-2 py-1"><button type="button" onClick={() => apply(template.id)} className="min-w-0 flex-1 truncate text-start text-[10.5px] text-q-ink hover:text-q-brand">{template.name}</button><button type="button" onClick={() => remove(template)} className="inline-flex size-7 items-center justify-center rounded text-q-faint hover:bg-q-hover hover:text-q-correctness" aria-label={`حذف ${template.name}`}><Trash2 className="size-3" /></button></li>)}</ul>}
      {creating && <div className="mt-3 space-y-2 border-t border-q-line pt-3">
        <label className="block text-[10px] text-q-soft">نام قالب<input value={name} onChange={(event) => setName(event.target.value)} className={cn(selectClass, 'mt-1')} /></label>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-[10px] text-q-soft">زبان<select value={language} onChange={(event) => setLanguage(event.target.value as BookLanguage)} className={cn(selectClass, 'mt-1')}><option value="persian">فارسی</option><option value="arabic">عربی</option><option value="english">انگلیسی</option></select></label>
          <label className="text-[10px] text-q-soft">نوع<select value={bookType} onChange={(event) => setBookType(event.target.value as BookType)} className={cn(selectClass, 'mt-1')}><option value="research">پژوهشی</option><option value="educational">آموزشی</option><option value="literary">ادبی</option><option value="poetry">شعر</option><option value="children">کودک</option><option value="custom">سفارشی</option></select></label>
          <label className="text-[10px] text-q-soft">قطع<select value={bookSize} onChange={(event) => setBookSize(event.target.value as BookSize)} className={cn(selectClass, 'mt-1')}><option value="raqi">رقعی</option><option value="vaziri">وزیری</option><option value="custom">سفارشی</option></select></label>
        </div>
        <label className="block text-[10px] text-q-soft">توضیحات<textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={2} className={cn(selectClass, 'mt-1 h-auto resize-y py-1.5')} /></label>
        <div className="flex gap-2"><button type="button" onClick={save} className="flex-1 rounded-[5px] bg-q-brand px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-q-brand-hover">ذخیره</button><button type="button" onClick={() => setCreating(false)} className="rounded-[5px] border border-q-line px-3 py-1.5 text-[11px] text-q-soft">انصراف</button></div>
      </div>}
      {message && <p role="status" className="mt-2 text-[10.5px] text-q-soft">{message}</p>}
    </section>
  )
}
