'use client'

import { useRef, useState } from 'react'
import { Trash2, Upload } from 'lucide-react'
import { BOOK_FONTS, fontStack, querySystemFontFamilies, systemFontStack, type StoredFont } from '@/lib/print/fonts'
import type { BodyTypography, HeadingTypography, PrintSettings } from '@/lib/print/types'

const inputClass = 'h-8 w-full rounded-[5px] border border-q-line bg-q-surface px-2 text-[11px] tabular-nums text-q-ink outline-none focus:border-q-brand focus:ring-2 focus:ring-q-brand/15'

export function TypographyPanel({ settings, onChange, customFonts, systemFonts, onChooseSystemFont, onInstallFont, onRemoveFont, fontBusy, pendingFont, onConfirmFont, onCancelFont }: {
  settings: PrintSettings
  onChange: (settings: PrintSettings) => void
  customFonts: StoredFont[]
  systemFonts: string[]
  onChooseSystemFont: (family: string) => void
  onInstallFont: (file: File) => void
  onRemoveFont: (id: string) => void
  fontBusy: boolean
  pendingFont: StoredFont | null
  onConfirmFont: () => void
  onCancelFont: () => void
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [availableFonts, setAvailableFonts] = useState<string[]>([])
  const [search, setSearch] = useState('')
  const [systemBusy, setSystemBusy] = useState(false)
  const [systemNotice, setSystemNotice] = useState('')
  const openSystemFonts = async () => {
    setPickerOpen(true)
    setSystemBusy(true)
    setSystemNotice('')
    setAvailableFonts([])
    try {
      const families = await querySystemFontFamilies()
      setAvailableFonts(families)
      if (families.length === 0) setSystemNotice('فونتی از سیستم دریافت نشد. می‌توانید فایل فونت را انتخاب کنید.')
    } catch (error) {
      setSystemNotice(error instanceof Error && error.message.includes('پشتیبانی نمی‌کند')
        ? error.message
        : 'دسترسی به فونت‌های سیستم داده نشد یا در این محیط مجاز نیست. می‌توانید فایل فونت را انتخاب کنید.')
    } finally { setSystemBusy(false) }
  }
  const patchBody = (values: Partial<BodyTypography>) => onChange({ ...settings, body: { ...settings.body, ...values } })
  const patchHeadings = (values: Partial<HeadingTypography>) => onChange({ ...settings, headings: { ...settings.headings, ...values } })
  const fonts = [
    ...BOOK_FONTS.map((font) => ({ value: font.stack, label: font.label })),
    ...systemFonts.map((family) => ({ value: systemFontStack(family), label: `${family} (سیستم)` })),
    ...customFonts.map((font) => ({ value: fontStack(font.family), label: `${font.label} (سفارشی)` })),
  ]

  return (
    <div className="space-y-4 p-3">
      <section className="space-y-3 rounded-lg border border-q-line bg-q-surface p-3">
        <div>
          <h3 className="text-xs font-semibold text-q-ink">متن اصلی</h3>
          <p className="mt-0.5 text-[10px] text-q-faint">تنظیمات در پیش‌نمایش صفحه و چاپ زنده اعمال می‌شوند.</p>
        </div>
        <label className="block text-[10.5px] text-q-soft">فونت متن
          <select value={settings.body.fontFamily} onChange={(event) => patchBody({ fontFamily: event.target.value })} className={`${inputClass} mt-1`}>
            {!fonts.some((font) => font.value === settings.body.fontFamily) && <option value={settings.body.fontFamily}>فونت جاری</option>}
            {fonts.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
          </select>
        </label>
        <input ref={fileInput} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) onInstallFont(file); event.target.value = '' }} />
        <button type="button" onClick={() => { if (pickerOpen) setPickerOpen(false); else void openSystemFonts() }} disabled={fontBusy || systemBusy} aria-expanded={pickerOpen} aria-controls="system-font-picker" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded border border-q-line text-[10.5px] text-q-soft hover:bg-q-hover disabled:opacity-60"><Upload className="size-3.5" />{systemBusy ? 'در حال دریافت فونت‌ها…' : fontBusy ? 'در حال بارگذاری…' : 'افزودن فونت'}</button>
        {pickerOpen && <div id="system-font-picker" className="space-y-2 rounded border border-q-line bg-q-canvas p-2">
          <p className="text-[10.5px] leading-5 text-q-soft">برای دیدن فونت‌های نصب‌شده ممکن است مرورگر اجازه بخواهد. فقط نام فونت انتخابی در این مرورگر نگهداری می‌شود.</p>
          {systemBusy && <p role="status" className="text-[10.5px] text-q-soft">در حال دریافت فهرست فونت‌های سیستم…</p>}
          {systemNotice && <p role="status" className="text-[10.5px] text-q-soft">{systemNotice}</p>}
          {availableFonts.length > 0 && <>
            <label className="block text-[10.5px] text-q-soft">جست‌وجوی فونت سیستم<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className={`${inputClass} mt-1`} placeholder="نام فونت" /></label>
            <label className="block text-[10.5px] text-q-soft">فونت‌های نصب‌شده
              <select aria-label="فونت‌های نصب‌شده" size={6} value="" onChange={(event) => { if (!event.target.value) return; onChooseSystemFont(event.target.value); setPickerOpen(false); setSearch('') }} className="mt-1 w-full rounded border border-q-line bg-q-surface p-1 text-xs text-q-ink">
                {availableFonts.filter((family) => family.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).map((family) => <option key={family} value={family}>{family}</option>)}
              </select>
            </label>
            {availableFonts.every((family) => !family.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) && <p role="status" className="text-[10.5px] text-q-soft">فونتی با این نام پیدا نشد.</p>}
          </>}
          <button type="button" onClick={() => fileInput.current?.click()} disabled={fontBusy} className="rounded border border-q-line px-2 py-1.5 text-[10.5px] text-q-soft">انتخاب فایل فونت از دستگاه</button>
        </div>}
        <p className="text-[10px] leading-5 text-q-faint">فونت انتخابی در صفحه‌آرایی و چاپ مرورگر اعمال می‌شود. در Word فقط نام واقعی فونت فرستاده می‌شود و فونت باید در دستگاه بازکننده نصب باشد؛ فایل فونت ارسال یا در Word جاسازی نمی‌شود. قالب ناشر و قلم‌های ویژه همچنان مستقل‌اند.</p>
        {customFonts.map((font) => <div key={font.id} className="flex items-center justify-between text-[10px] text-q-soft"><span>{font.label}</span><button type="button" onClick={() => onRemoveFont(font.id)} className="inline-flex size-7 items-center justify-center rounded hover:bg-q-hover hover:text-q-correctness" aria-label={`حذف فونت ${font.label}`}><Trash2 className="size-3" /></button></div>)}
        {pendingFont && <div className="space-y-2 rounded-md border border-q-brand/40 bg-q-brand-soft/40 p-2.5"><p className="text-[10.5px] font-semibold text-q-brand-ink">پیش‌نمایش فونت: {pendingFont.label}</p><p dir="rtl" style={{ fontFamily: `"${pendingFont.family}"` }} className="text-[13px] leading-7 text-q-ink">نمونهٔ متن فارسی — The quick brown fox jumps over the lazy dog ۰۱۲۳۴۵۶۷۸۹</p><div className="flex gap-2"><button type="button" onClick={onConfirmFont} className="flex-1 rounded border border-q-brand bg-q-brand px-2 py-1 text-[10.5px] text-white">اعمال فونت</button><button type="button" onClick={onCancelFont} className="flex-1 rounded border border-q-line px-2 py-1 text-[10.5px] text-q-soft">انصراف</button></div></div>}
        <div className="grid grid-cols-2 gap-2">
          <NumberControl label="اندازه" value={settings.body.fontSizePt} min={5} max={40} step={0.5} unit="pt" onChange={(fontSizePt) => patchBody({ fontSizePt })} />
          <NumberControl label="ارتفاع خط" value={settings.body.lineHeight} min={1} max={3.5} step={0.05} onChange={(lineHeight) => patchBody({ lineHeight })} />
          <NumberControl label="تورفتگی خط اول" value={settings.body.firstLineIndentMm} min={0} max={40} step={0.5} unit="mm" onChange={(firstLineIndentMm) => patchBody({ firstLineIndentMm })} />
          <NumberControl label="فاصله پاراگراف" value={settings.body.paragraphGapMm} min={0} max={20} step={0.2} unit="mm" onChange={(paragraphGapMm) => patchBody({ paragraphGapMm })} />
        </div>
        <fieldset>
          <legend className="mb-1 text-[10.5px] text-q-soft">تراز متن</legend>
          <div className="grid grid-cols-3 gap-1">
            {(['justify', 'start', 'center'] as const).map((align, index) => <button key={align} type="button" aria-pressed={settings.body.align === align} onClick={() => patchBody({ align })} className={`h-8 rounded border text-[10.5px] ${settings.body.align === align ? 'border-q-brand bg-q-brand-soft text-q-brand-ink' : 'border-q-line text-q-soft hover:bg-q-hover'}`}>{['هم‌تراز', 'راست‌چین', 'وسط‌چین'][index]}</button>)}
          </div>
        </fieldset>
      </section>

      <section className="space-y-3 rounded-lg border border-q-line bg-q-surface p-3">
        <h3 className="text-xs font-semibold text-q-ink">تنظیمات پیشرفته</h3>
        <RangeControl label="فاصله حروف" value={settings.body.letterSpacingEm} min={-0.1} max={0.3} step={0.01} unit="em" onChange={(letterSpacingEm) => patchBody({ letterSpacingEm })} />
        <RangeControl label="فاصله واژه‌ها" value={settings.body.wordSpacingEm} min={-0.2} max={1} step={0.05} unit="em" onChange={(wordSpacingEm) => patchBody({ wordSpacingEm })} />
        <ToggleControl label="کرنینگ" checked={settings.body.autoKern} onChange={(autoKern) => patchBody({ autoKern })} />
        <ToggleControl label="اتصال‌های قلم (Ligatures)" checked={settings.body.ligatures} onChange={(ligatures) => patchBody({ ligatures })} />
      </section>

      <section className="space-y-3 rounded-lg border border-q-line bg-q-surface p-3">
        <h3 className="text-xs font-semibold text-q-ink">تیترها</h3>
        <label className="block text-[10.5px] text-q-soft">فونت تیترها
          <select value={settings.headings.fontFamily} onChange={(event) => patchHeadings({ fontFamily: event.target.value })} className={`${inputClass} mt-1`}>
            {!fonts.some((font) => font.value === settings.headings.fontFamily) && <option value={settings.headings.fontFamily}>فونت جاری</option>}
            {fonts.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <NumberControl label="عنوان فصل" value={settings.headings.chapterPt} min={6} max={60} step={0.5} unit="pt" onChange={(chapterPt) => patchHeadings({ chapterPt })} />
          <NumberControl label="زیرعنوان" value={settings.headings.sectionPt} min={6} max={60} step={0.5} unit="pt" onChange={(sectionPt) => patchHeadings({ sectionPt })} />
          <NumberControl label="فاصله خط تیتر" value={settings.headings.lineHeight} min={1} max={3} step={0.05} onChange={(lineHeight) => patchHeadings({ lineHeight })} />
          <NumberControl label="فاصله بالای تیتر" value={settings.headings.spaceBeforeMm} min={0} max={40} step={0.5} unit="mm" onChange={(spaceBeforeMm) => patchHeadings({ spaceBeforeMm })} />
        </div>
        <label className="block text-[10.5px] text-q-soft">وزن قلم تیتر<select value={String(settings.headings.weight)} onChange={(event) => patchHeadings({ weight: Number(event.target.value) })} className={`${inputClass} mt-1`}><option value="400">معمولی</option><option value="600">نیمه‌ضخیم</option><option value="700">ضخیم</option><option value="800">خیلی ضخیم</option><option value="900">سیاه</option></select></label>
        <fieldset>
          <legend className="mb-1 text-[10.5px] text-q-soft">تراز تیتر</legend>
          <div className="grid grid-cols-2 gap-1">{(['center', 'start'] as const).map((align) => <button key={align} type="button" aria-pressed={settings.headings.align === align} onClick={() => patchHeadings({ align })} className={`h-8 rounded border text-[10.5px] ${settings.headings.align === align ? 'border-q-brand bg-q-brand-soft text-q-brand-ink' : 'border-q-line text-q-soft hover:bg-q-hover'}`}>{align === 'center' ? 'وسط‌چین' : 'راست‌چین'}</button>)}</div>
        </fieldset>
      </section>

      <TypographyPreview settings={settings} />
    </div>
  )
}

function NumberControl({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (value: number) => void }) {
  return <label className="block text-[10px] text-q-soft">{label}<span className="relative mt-1 block"><input type="number" min={min} max={max} step={step} value={value} onChange={(event) => { const next = Number(event.target.value); if (Number.isFinite(next)) onChange(Math.max(min, Math.min(max, next))) }} className={`${inputClass} ${unit ? 'pe-8' : ''}`} />{unit && <span className="pointer-events-none absolute inset-y-0 end-2 flex items-center text-[9px] text-q-faint">{unit}</span>}</span></label>
}

function RangeControl({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (value: number) => void }) {
  return <label className="block text-[10.5px] text-q-soft"> <span className="flex justify-between"><span>{label}</span><span className="tabular-nums text-q-faint">{value.toFixed(2)} {unit}</span></span><input type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} className="mt-2 w-full accent-[var(--q-brand)]" /></label>
}

function ToggleControl({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <label className="flex min-h-9 cursor-pointer items-center justify-between gap-3 text-[10.5px] text-q-soft"><span>{label}</span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="size-4 accent-[var(--q-brand)]" /></label>
}

function TypographyPreview({ settings }: { settings: PrintSettings }) {
  return <section className="space-y-2 rounded-lg border border-q-line bg-q-canvas p-3"><div><h3 className="text-xs font-semibold text-q-ink">پیش‌نمایش زنده</h3><p className="text-[10px] text-q-faint">نمونه‌ای برای بررسی فونت و فاصله‌ها</p></div><div dir="rtl" className="rounded border border-q-line bg-white p-4 text-[#252525] shadow-sm" style={{ fontFamily: settings.body.fontFamily, fontSize: `${settings.body.fontSizePt}pt`, lineHeight: settings.body.lineHeight, letterSpacing: `${settings.body.letterSpacingEm}em`, wordSpacing: `${settings.body.wordSpacingEm}em`, fontKerning: settings.body.autoKern ? 'normal' : 'none', fontVariantLigatures: settings.body.ligatures ? 'normal' : 'none', textAlign: settings.body.align === 'justify' ? 'justify' : settings.body.align === 'center' ? 'center' : 'right' }}><h4 className="mb-2 font-bold" style={{ fontFamily: settings.headings.fontFamily, fontSize: `${settings.headings.chapterPt}pt`, lineHeight: settings.headings.lineHeight, textAlign: settings.headings.align === 'center' ? 'center' : 'right' }}>عنوان نمونهٔ فصل</h4><p className="indent-5">این یک نمونه متن فارسی است تا اثر تغییر قلم، اندازه و فاصلهٔ خطوط را هم‌زمان ببینید.</p><p className="mt-2">چیدمان متن هنگام تغییر تنظیمات در همین پنل به‌روز می‌شود.</p></div></section>
}
