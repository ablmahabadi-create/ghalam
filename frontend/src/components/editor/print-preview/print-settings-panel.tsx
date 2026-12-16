'use client'

import { useEffect, useState } from 'react'
import { LayoutTemplate, Palette, Plus, RotateCcw, Ruler, Trash2, Type } from 'lucide-react'

import { cn } from '@/lib/utils'
import { TemplateSelector } from './template-selector'
import { TypographyPanel } from './typography-panel'
import { Field, inputClass, MarginDiagram, miniButton, NumberField, Section, Segmented, Select, Toggle } from './print-settings-controls'
import type { StoredFont } from '@/lib/print/fonts'
import { STANDARD_SIZES, faDigits, fromMm, loadPresets, savePresets, toMm } from '@/lib/print/settings'
import type { EdgeAlign, LengthUnit, PageNumberFormat, PagePreset, PageSetup, PageNumbering, PaperStyle, PaperTone, PrintSettings, RunningHeader } from '@/lib/print/types'


export interface PrintSettingsPanelProps {
  settings: PrintSettings
  onChange: (next: PrintSettings) => void
  onReset: () => void
  customFonts: StoredFont[]
  systemFonts: string[]
  onChooseSystemFont: (family: string) => void
  onInstallFont: (file: File) => void
  onRemoveFont: (id: string) => void
  fontBusy: boolean
  notice: string | null
  pendingFont: StoredFont | null
  onConfirmFont: () => void
  onCancelFont: () => void
}

/** ستون تنظیمات پیش‌نمایش چاپ: قطع، حاشیه، تایپوگرافی، سرصفحه، کاغذ. */
export function PrintSettingsPanel({
  settings,
  onChange,
  onReset,
  customFonts,
  systemFonts,
  onChooseSystemFont,
  onInstallFont,
  onRemoveFont,
  fontBusy,
  notice,
  pendingFont,
  onConfirmFont,
  onCancelFont,
}: PrintSettingsPanelProps) {
  const [activeTab, setActiveTab] = useState<'page' | 'typography' | 'other'>('page')
  const [presets, setPresets] = useState<PagePreset[]>([])
  const [presetName, setPresetName] = useState('')
  const [naming, setNaming] = useState(false)

  useEffect(() => setPresets(loadPresets()), [])

  const patchPage = (values: Partial<PageSetup>) => onChange({ ...settings, page: { ...settings.page, ...values } })
  const patchHeader = (values: Partial<RunningHeader>) => onChange({ ...settings, header: { ...settings.header, ...values } })
  const patchNumbering = (values: Partial<PageNumbering>) => onChange({ ...settings, numbering: { ...settings.numbering, ...values } })
  const patchPaper = (values: Partial<PaperStyle>) => onChange({ ...settings, paper: { ...settings.paper, ...values } })
  const unit = settings.page.unit
  const displayWidth = fromMm(settings.page.widthMm, unit)
  const displayHeight = fromMm(settings.page.heightMm, unit)
  const applySize = (presetId: string) => {
    const preset = STANDARD_SIZES.find((item) => item.id === presetId) ?? presets.find((item) => item.id === presetId)
    if (!preset) return
    patchPage({ widthMm: preset.widthMm, heightMm: preset.heightMm, marginTopMm: preset.marginTopMm, marginBottomMm: preset.marginBottomMm, marginInnerMm: preset.marginInnerMm, marginOuterMm: preset.marginOuterMm })
  }
  const savePreset = () => {
    const name = presetName.trim() || `${faDigits(settings.page.widthMm)} × ${faDigits(settings.page.heightMm)}`
    const next: PagePreset[] = [...presets, { id: `custom-${Date.now()}`, name, widthMm: settings.page.widthMm, heightMm: settings.page.heightMm, marginTopMm: settings.page.marginTopMm, marginBottomMm: settings.page.marginBottomMm, marginInnerMm: settings.page.marginInnerMm, marginOuterMm: settings.page.marginOuterMm }].slice(-12)
    setPresets(next); savePresets(next); setPresetName(''); setNaming(false)
  }
  const removePreset = (id: string) => { const next = presets.filter((preset) => preset.id !== id); setPresets(next); savePresets(next) }
  const marginField = (label: string, key: keyof PageSetup) => <NumberField label={label} unit="mm" min={0} max={90} step={1} value={settings.page[key] as number} onChange={(value) => patchPage({ [key]: value } as Partial<PageSetup>)} />
  return (
    <div className="flex h-full min-h-0 flex-col">
      <TemplateSelector
        currentSettings={settings}
        onApplyTemplate={onChange}
        onSaveAsTemplate={() => undefined}
      />
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-q-line px-3">
        <span className="text-[11.5px] font-semibold text-q-ink">تنظیمات چاپ</span>
        <button
          type="button"
          onClick={onReset}
          className="ms-auto inline-flex items-center gap-1 text-[10.5px] text-q-faint transition hover:text-q-ink"
          title="بازگردانی تنظیمات پیش‌فرض"
        >
          <RotateCcw className="size-3" />
          پیش‌فرض
        </button>
      </div>

      <div className="q-scroll min-h-0 flex-1 overflow-y-auto">
        {notice && (
          <p className="mx-3 mt-2 rounded-[5px] border border-q-line bg-q-hover/60 px-2 py-1.5 text-[10.5px] leading-5 text-q-soft">
            {notice}
          </p>
        )}

        <div role="tablist" aria-label="گروه تنظیمات چاپ" className="sticky top-0 z-10 grid grid-cols-3 border-b border-q-line bg-q-surface p-1">
          {([
            { id: 'page', label: 'صفحه' },
            { id: 'typography', label: 'تایپوگرافی' },
            { id: 'other', label: 'سربرگ و کاغذ' },
          ] as const).map((tab) => (
            <button key={tab.id} id={`print-tab-${tab.id}`} type="button" role="tab" aria-controls={`print-panel-${tab.id}`} aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={cn('h-8 rounded text-[10.5px] transition', activeTab === tab.id ? 'bg-q-brand-soft font-semibold text-q-brand-ink' : 'text-q-soft hover:bg-q-hover')}>
              {tab.label}
            </button>
          ))}
        </div>

        <div id="print-panel-page" role="tabpanel" aria-labelledby="print-tab-page" hidden={activeTab !== 'page'}>

        <Section title="قطع کتاب" icon={<Ruler className="size-3.5" />} defaultOpen>
          <Field label="پیش‌تنظیم‌ها">
            <Select
              value=""
              ariaLabel="پیش‌تنظیم قطع کتاب"
              onChange={applySize}
              options={[
                { value: '', label: 'انتخاب قطع…' },
                ...STANDARD_SIZES.map((preset) => ({ value: preset.id, label: preset.name })),
                ...presets.map((preset) => ({ value: preset.id, label: `${preset.name} (من)` })),
              ]}
            />
          </Field>

          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label="عرض"
                unit={unit}
                min={5}
                max={42}
                step={0.1}
                value={displayWidth}
                onChange={(value) => patchPage({ widthMm: toMm(value, unit) })}
              />
              <NumberField
                label="ارتفاع"
                unit={unit}
                min={5}
                max={42}
                step={0.1}
                value={displayHeight}
                onChange={(value) => patchPage({ heightMm: toMm(value, unit) })}
              />
            </div>
            <Segmented<LengthUnit>
              value={unit}
              onChange={(value) => patchPage({ unit: value })}
              options={[
                { value: 'mm', label: 'mm' },
                { value: 'cm', label: 'cm' },
              ]}
            />
          </div>

          {naming ? (
            <div className="flex items-center gap-1.5">
              <input
                autoFocus
                value={presetName}
                onChange={(event) => setPresetName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') savePreset()
                  if (event.key === 'Escape') setNaming(false)
                }}
                placeholder="نام پیش‌تنظیم"
                className={inputClass}
              />
              <button type="button" onClick={savePreset} className={cn(miniButton, 'shrink-0')}>
                ذخیره
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setNaming(true)}
              className={cn(miniButton, 'w-full')}
            >
              <Plus className="size-3" />
              ذخیرهٔ این قطع به‌عنوان پیش‌تنظیم
            </button>
          )}

          {presets.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {presets.map((preset) => (
                <span
                  key={preset.id}
                  className="inline-flex items-center gap-1 rounded-full border border-q-line py-0.5 pe-1 ps-2 text-[10px] text-q-soft"
                >
                  <button type="button" onClick={() => applySize(preset.id)} className="hover:text-q-ink">
                    {preset.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => removePreset(preset.id)}
                    className="text-q-faint transition hover:text-[var(--q-correctness)]"
                    aria-label={`حذف پیش‌تنظیم ${preset.name}`}
                  >
                    <Trash2 className="size-2.5" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </Section>

        <Section title="حاشیه‌ها" icon={<LayoutTemplate className="size-3.5" />}>
          <MarginDiagram page={settings.page} />
          <div className="grid grid-cols-2 gap-2">
            {marginField('بالا', 'marginTopMm')}
            {marginField('پایین', 'marginBottomMm')}
            {marginField('داخل (عطف)', 'marginInnerMm')}
            {marginField('بیرون (لبه)', 'marginOuterMm')}
          </div>
        </Section>

        </div>


        {activeTab === 'typography' && <div id="print-panel-typography" role="tabpanel" aria-labelledby="print-tab-typography"><TypographyPanel settings={settings} onChange={onChange} customFonts={customFonts} systemFonts={systemFonts} onChooseSystemFont={onChooseSystemFont} onInstallFont={onInstallFont} onRemoveFont={onRemoveFont} fontBusy={fontBusy} pendingFont={pendingFont} onConfirmFont={onConfirmFont} onCancelFont={onCancelFont} /></div>}

        <div id="print-panel-other" role="tabpanel" aria-labelledby="print-tab-other" hidden={activeTab !== 'other'}>

        <Section title="سرصفحه و شمارهٔ صفحه" icon={<Type className="size-3.5" />}>
          <Toggle
            label="سرصفحه (Running Header)"
            checked={settings.header.enabled}
            onChange={(enabled) => patchHeader({ enabled })}
          />
          {settings.header.enabled && (
            <div className="space-y-2">
              <Toggle
                label="عنوان سند به‌جای متن دلخواه"
                checked={settings.header.useDocTitle}
                onChange={(useDocTitle) => patchHeader({ useDocTitle })}
              />
              {!settings.header.useDocTitle && (
                <Field label="متن سرصفحه">
                  <input
                    value={settings.header.text}
                    onChange={(event) => patchHeader({ text: event.target.value })}
                    placeholder="مثلاً نام کتاب یا فصل"
                    className={inputClass}
                  />
                </Field>
              )}
              <div className="grid grid-cols-2 gap-2">
                <NumberField
                  label="اندازهٔ سرصفحه"
                  unit="pt"
                  min={5}
                  max={20}
                  step={0.5}
                  value={settings.header.fontSizePt}
                  onChange={(fontSizePt) => patchHeader({ fontSizePt })}
                />
                <Field label="موقعیت">
                  <Select<EdgeAlign>
                    value={settings.header.align}
                    ariaLabel="موقعیت سرصفحه"
                    onChange={(align) => patchHeader({ align })}
                    options={[
                      { value: 'outer', label: 'بیرون (لبه)' },
                      { value: 'inner', label: 'داخل (عطف)' },
                      { value: 'center', label: 'وسط' },
                    ]}
                  />
                </Field>
              </div>
              <Toggle
                label="خط جداکنندهٔ نازک"
                checked={settings.header.rule}
                onChange={(rule) => patchHeader({ rule })}
              />
            </div>
          )}

          <div className="mt-1 h-px bg-q-line" />

          <Toggle
            label="شمارهٔ صفحه"
            checked={settings.numbering.enabled}
            onChange={(enabled) => patchNumbering({ enabled })}
          />
          {settings.numbering.enabled && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Field label="قالب عدد">
                  <Select<PageNumberFormat>
                    value={settings.numbering.format}
                    ariaLabel="قالب شمارهٔ صفحه"
                    onChange={(format) => patchNumbering({ format })}
                    options={[
                      { value: 'plain', label: '۱' },
                      { value: 'page', label: 'صفحهٔ ۱' },
                      { value: 'dash', label: '— ۱ —' },
                      { value: 'of', label: '۱ از ۲۴' },
                    ]}
                  />
                </Field>
                <NumberField
                  label="اندازه"
                  unit="pt"
                  min={5}
                  max={20}
                  step={0.5}
                  value={settings.numbering.fontSizePt}
                  onChange={(fontSizePt) => patchNumbering({ fontSizePt })}
                />
              </div>
              <Field label="موقعیت">
                <Segmented<EdgeAlign>
                  value={settings.numbering.position}
                  onChange={(position) => patchNumbering({ position })}
                  options={[
                    { value: 'outer', label: 'بیرون' },
                    { value: 'center', label: 'وسط' },
                    { value: 'inner', label: 'داخل' },
                  ]}
                />
              </Field>
            </>
          )}
        </Section>

        <Section title="کاغذ و بافت" icon={<Palette className="size-3.5" />}>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: 'white' as PaperTone, label: 'سفید خالص', color: '#ffffff' },
                { value: 'cream' as PaperTone, label: 'کرم کتابی', color: '#f6f1e4' },
                { value: 'dark' as PaperTone, label: 'تیره', color: '#171a1f' },
              ]
            ).map((tone) => (
              <button
                key={tone.value}
                type="button"
                onClick={() => patchPaper({ tone: tone.value })}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-[6px] border p-1.5 text-[10px] transition',
                  settings.paper.tone === tone.value
                    ? 'border-q-brand text-q-brand-ink'
                    : 'border-q-line text-q-soft hover:bg-q-hover',
                )}
              >
                <span
                  className="h-7 w-full rounded-[3px] border border-black/10"
                  style={{ background: tone.color }}
                />
                {tone.label}
              </button>
            ))}
          </div>
          <Toggle
            label="بافت کاغذ (Texture)"
            checked={settings.paper.texture}
            onChange={(texture) => patchPaper({ texture })}
          />
        </Section>

        </div>
      </div>
    </div>
  )
}
