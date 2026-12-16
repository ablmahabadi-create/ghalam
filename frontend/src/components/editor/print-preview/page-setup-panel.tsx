'use client'

import { useEffect, useState } from 'react'
import { LayoutTemplate, Plus, Ruler, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { faDigits, fromMm, loadPresets, savePresets, STANDARD_SIZES, toMm } from '@/lib/print/settings'
import type { LengthUnit, PagePreset, PageSetup, PrintSettings } from '@/lib/print/types'
import { Field, inputClass, MarginDiagram, miniButton, NumberField, Section, Segmented, Select } from './print-settings-controls'

export function PageSetupPanel({ settings, onChange }: { settings: PrintSettings; onChange: (settings: PrintSettings) => void }) {
  const [presets, setPresets] = useState<PagePreset[]>([])
  const [presetName, setPresetName] = useState('')
  const [naming, setNaming] = useState(false)
  const unit = settings.page.unit
  const displayWidth = fromMm(settings.page.widthMm, unit)
  const displayHeight = fromMm(settings.page.heightMm, unit)
  const patchPage = (values: Partial<PageSetup>) => onChange({ ...settings, page: { ...settings.page, ...values } })

  useEffect(() => setPresets(loadPresets()), [])

  const applySize = (presetId: string) => {
    const preset = STANDARD_SIZES.find((item) => item.id === presetId) ?? presets.find((item) => item.id === presetId)
    if (!preset) return
    patchPage({ widthMm: preset.widthMm, heightMm: preset.heightMm, marginTopMm: preset.marginTopMm, marginBottomMm: preset.marginBottomMm, marginInnerMm: preset.marginInnerMm, marginOuterMm: preset.marginOuterMm })
  }

  const savePreset = () => {
    const name = presetName.trim() || `${faDigits(settings.page.widthMm)} × ${faDigits(settings.page.heightMm)}`
    const next: PagePreset[] = [...presets, {
      id: `custom-${Date.now()}`,
      name,
      widthMm: settings.page.widthMm,
      heightMm: settings.page.heightMm,
      marginTopMm: settings.page.marginTopMm,
      marginBottomMm: settings.page.marginBottomMm,
      marginInnerMm: settings.page.marginInnerMm,
      marginOuterMm: settings.page.marginOuterMm,
    }].slice(-12)
    setPresets(next)
    savePresets(next)
    setPresetName('')
    setNaming(false)
  }

  const removePreset = (id: string) => {
    const next = presets.filter((preset) => preset.id !== id)
    setPresets(next)
    savePresets(next)
  }

  const marginField = (label: string, key: keyof PageSetup) => <NumberField label={label} unit="mm" min={0} max={90} step={1} value={settings.page[key] as number} onChange={(value) => patchPage({ [key]: value } as Partial<PageSetup>)} />

  return <>
    <Section title="قطع کتاب" icon={<Ruler className="size-3.5" />} defaultOpen>
      <Field label="پیش‌تنظیم‌ها"><Select value="" ariaLabel="پیش‌تنظیم قطع کتاب" onChange={applySize} options={[{ value: '', label: 'انتخاب قطع…' }, ...STANDARD_SIZES.map((preset) => ({ value: preset.id, label: preset.name })), ...presets.map((preset) => ({ value: preset.id, label: `${preset.name} (من)` }))]} /></Field>
      <div className="grid grid-cols-[1fr_auto] items-end gap-2"><div className="grid grid-cols-2 gap-2"><NumberField label="عرض" unit={unit} min={5} max={42} step={0.1} value={displayWidth} onChange={(value) => patchPage({ widthMm: toMm(value, unit) })} /><NumberField label="ارتفاع" unit={unit} min={5} max={42} step={0.1} value={displayHeight} onChange={(value) => patchPage({ heightMm: toMm(value, unit) })} /></div><Segmented<LengthUnit> value={unit} onChange={(value) => patchPage({ unit: value })} options={[{ value: 'mm', label: 'mm' }, { value: 'cm', label: 'cm' }]} /></div>
      {naming ? <div className="flex items-center gap-1.5"><input autoFocus value={presetName} onChange={(event) => setPresetName(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') savePreset(); if (event.key === 'Escape') setNaming(false) }} placeholder="نام پیش‌تنظیم" className={inputClass} /><button type="button" onClick={savePreset} className={cn(miniButton, 'shrink-0')}>ذخیره</button></div> : <button type="button" onClick={() => setNaming(true)} className={cn(miniButton, 'w-full')}><Plus className="size-3" />ذخیرهٔ این قطع به‌عنوان پیش‌تنظیم</button>}
      {presets.length > 0 && <div className="flex flex-wrap gap-1">{presets.map((preset) => <span key={preset.id} className="inline-flex items-center gap-1 rounded-full border border-q-line py-0.5 pe-1 ps-2 text-[10px] text-q-soft"><button type="button" onClick={() => applySize(preset.id)} className="hover:text-q-ink">{preset.name}</button><button type="button" onClick={() => removePreset(preset.id)} className="text-q-faint transition hover:text-[var(--q-correctness)]" aria-label={`حذف پیش‌تنظیم ${preset.name}`}><Trash2 className="size-2.5" /></button></span>)}</div>}
    </Section>
    <Section title="حاشیه‌ها" icon={<LayoutTemplate className="size-3.5" />}><MarginDiagram page={settings.page} /><div className="grid grid-cols-2 gap-2">{marginField('بالا', 'marginTopMm')}{marginField('پایین', 'marginBottomMm')}{marginField('داخل (عطف)', 'marginInnerMm')}{marginField('بیرون (لبه)', 'marginOuterMm')}</div></Section>
  </>
}
