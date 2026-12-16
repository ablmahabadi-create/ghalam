'use client'

import { Palette, Type } from 'lucide-react'
import { NumberField, Field, Section, Segmented, Select, Toggle } from './print-settings-controls'
import type { EdgeAlign, PageNumberFormat, PageNumbering, PaperStyle, PaperTone, PrintSettings, RunningHeader } from '@/lib/print/types'

export function PrintOutputOptions({ settings, onChange }: { settings: PrintSettings; onChange: (settings: PrintSettings) => void }) {
  const patchHeader = (values: Partial<RunningHeader>) => onChange({ ...settings, header: { ...settings.header, ...values } })
  const patchNumbering = (values: Partial<PageNumbering>) => onChange({ ...settings, numbering: { ...settings.numbering, ...values } })
  const patchPaper = (values: Partial<PaperStyle>) => onChange({ ...settings, paper: { ...settings.paper, ...values } })

  return <>
    <Section title="سرصفحه و شمارهٔ صفحه" icon={<Type className="size-3.5" />}>
      <Toggle label="سرصفحه (Running Header)" checked={settings.header.enabled} onChange={(enabled) => patchHeader({ enabled })} />
      {settings.header.enabled && <div className="space-y-2">
        <Toggle label="عنوان سند به‌جای متن دلخواه" checked={settings.header.useDocTitle} onChange={(useDocTitle) => patchHeader({ useDocTitle })} />
        {!settings.header.useDocTitle && <Field label="متن سرصفحه"><input value={settings.header.text} onChange={(event) => patchHeader({ text: event.target.value })} placeholder="مثلاً نام کتاب یا فصل" className="h-7 w-full rounded-[5px] border border-q-line bg-q-surface px-1.5 text-[11.5px] text-q-ink outline-none focus:border-q-brand focus:ring-2 focus:ring-q-brand/15" /></Field>}
        <div className="grid grid-cols-2 gap-2"><NumberField label="اندازهٔ سرصفحه" unit="pt" min={5} max={20} step={0.5} value={settings.header.fontSizePt} onChange={(fontSizePt) => patchHeader({ fontSizePt })} /><Field label="موقعیت"><Select<EdgeAlign> value={settings.header.align} ariaLabel="موقعیت سرصفحه" onChange={(align) => patchHeader({ align })} options={[{ value: 'outer', label: 'بیرون (لبه)' }, { value: 'inner', label: 'داخل (عطف)' }, { value: 'center', label: 'وسط' }]} /></Field></div>
        <Toggle label="خط جداکنندهٔ نازک" checked={settings.header.rule} onChange={(rule) => patchHeader({ rule })} />
      </div>}
      <div className="mt-1 h-px bg-q-line" />
      <Toggle label="شمارهٔ صفحه" checked={settings.numbering.enabled} onChange={(enabled) => patchNumbering({ enabled })} />
      {settings.numbering.enabled && <><div className="grid grid-cols-2 gap-2"><Field label="قالب عدد"><Select<PageNumberFormat> value={settings.numbering.format} ariaLabel="قالب شمارهٔ صفحه" onChange={(format) => patchNumbering({ format })} options={[{ value: 'plain', label: '۱' }, { value: 'page', label: 'صفحهٔ ۱' }, { value: 'dash', label: '— ۱ —' }, { value: 'of', label: '۱ از ۲۴' }]} /></Field><NumberField label="اندازه" unit="pt" min={5} max={20} step={0.5} value={settings.numbering.fontSizePt} onChange={(fontSizePt) => patchNumbering({ fontSizePt })} /></div><Field label="موقعیت"><Segmented<EdgeAlign> value={settings.numbering.position} onChange={(position) => patchNumbering({ position })} options={[{ value: 'outer', label: 'بیرون' }, { value: 'center', label: 'وسط' }, { value: 'inner', label: 'داخل' }]} /></Field></>}
    </Section>
    <Section title="کاغذ و بافت" icon={<Palette className="size-3.5" />}>
      <div className="grid grid-cols-3 gap-1.5">{([{ value: 'white' as PaperTone, label: 'سفید خالص', color: '#ffffff' }, { value: 'cream' as PaperTone, label: 'کرم کتابی', color: '#f6f1e4' }, { value: 'dark' as PaperTone, label: 'تیره', color: '#171a1f' }]).map((tone) => <button key={tone.value} type="button" onClick={() => patchPaper({ tone: tone.value })} className={`flex flex-col items-center gap-1 rounded-[6px] border p-1.5 text-[10px] transition ${settings.paper.tone === tone.value ? 'border-q-brand text-q-brand-ink' : 'border-q-line text-q-soft hover:bg-q-hover'}`}><span className="h-7 w-full rounded-[3px] border border-black/10" style={{ background: tone.color }} />{tone.label}</button>)}</div>
      <Toggle label="بافت کاغذ (Texture)" checked={settings.paper.texture} onChange={(texture) => patchPaper({ texture })} />
    </Section>
  </>
}
