'use client'

import { useEffect, useState } from 'react'
import { RotateCcw, Printer, Save } from 'lucide-react'
import { apiGet, apiPost, apiPut } from '@/lib/api/client'
import { cn } from '@/lib/utils'
import {
  DEFAULT_PRINT_SETTINGS,
  STANDARD_SIZES,
  fromMm,
  toMm,
} from '@/lib/print/settings'
import type { PrintSettings } from '@/lib/print/types'

const ADMIN_PRINT_DEFAULTS_KEY = 'qalam-admin-print-defaults'

export function loadAdminPrintDefaults(): PrintSettings | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(ADMIN_PRINT_DEFAULTS_KEY)
    if (!raw) return null
    return JSON.parse(raw) as PrintSettings
  } catch {
    return null
  }
}

export function saveAdminPrintDefaults(settings: PrintSettings): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ADMIN_PRINT_DEFAULTS_KEY, JSON.stringify(settings))
  } catch {
    // ذخیره‌سازی مرورگر پر است
  }
}

export function AdminPrintDefaultsPanel() {
  const [settings, setSettings] = useState<PrintSettings>(DEFAULT_PRINT_SETTINGS)
  const [revision, setRevision] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await apiGet<{ settingsJson: string; revision: string } | null>('/api/admin/print-defaults')
        if (cancelled) return
        if (data && data.settingsJson) {
          try { setSettings(JSON.parse(data.settingsJson) as PrintSettings) } catch { setSettings(DEFAULT_PRINT_SETTINGS) }
          setRevision(data.revision)
        }
      } catch {
        // fallback to defaults
      }
    }
    void load()
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (saved) {
      const timer = setTimeout(() => setSaved(false), 2000)
      return () => clearTimeout(timer)
    }
  }, [saved])

  const handleSave = async () => {
    try {
      const data = await apiPut<{ settingsJson: string; revision: string }>('/api/admin/print-defaults', {
        settingsJson: JSON.stringify(settings),
        expectedRevision: revision,
      })
      setRevision(data.revision)
      setSaved(true)
    } catch {
      // ignore
    }
  }

  const handleReset = async () => {
    setSettings(DEFAULT_PRINT_SETTINGS)
    try {
      await apiPost('/api/admin/print-defaults/reset', {})
      const data = await apiGet<{ settingsJson: string; revision: string } | null>('/api/admin/print-defaults')
      if (data) setRevision(data.revision)
      setSaved(true)
    } catch {
      // ignore
    }
  }

  const applySize = (presetId: string) => {
    const preset = STANDARD_SIZES.find((item) => item.id === presetId)
    if (!preset) return
    setSettings((prev) => ({
      ...prev,
      page: {
        ...prev.page,
        widthMm: preset.widthMm,
        heightMm: preset.heightMm,
        marginTopMm: preset.marginTopMm,
        marginBottomMm: preset.marginBottomMm,
        marginInnerMm: preset.marginInnerMm,
        marginOuterMm: preset.marginOuterMm,
      },
    }))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Printer className="size-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">تنظیمات پیش‌فرض چاپ کتاب</h3>
      </div>
      <p className="text-xs text-muted-foreground">
        این تنظیمات به عنوان پیش‌فرض برای تمام کاربران هنگام باز کردن پیش‌نمایش چاپ اعمال می‌شوند.
      </p>

      {/* Page Size Preset */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">قطع کتاب</label>
        <select
          value=""
          onChange={(e) => applySize(e.target.value)}
          className="input-field w-full text-sm cursor-pointer"
        >
          <option value="">انتخاب قطع…</option>
          {STANDARD_SIZES.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>
      </div>

      {/* Page Dimensions */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">عرض (mm)</label>
          <input
            type="number"
            value={fromMm(settings.page.widthMm, 'mm')}
            onChange={(e) => setSettings((prev) => ({
              ...prev,
              page: { ...prev.page, widthMm: toMm(Number(e.target.value), 'mm') },
            }))}
            className="input-field w-full text-sm"
            min={50}
            max={420}
            step={1}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">ارتفاع (mm)</label>
          <input
            type="number"
            value={fromMm(settings.page.heightMm, 'mm')}
            onChange={(e) => setSettings((prev) => ({
              ...prev,
              page: { ...prev.page, heightMm: toMm(Number(e.target.value), 'mm') },
            }))}
            className="input-field w-full text-sm"
            min={50}
            max={420}
            step={1}
          />
        </div>
      </div>

      {/* Margins */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">حاشیهٔ بالا (mm)</label>
          <input
            type="number"
            value={settings.page.marginTopMm}
            onChange={(e) => setSettings((prev) => ({
              ...prev,
              page: { ...prev.page, marginTopMm: Number(e.target.value) },
            }))}
            className="input-field w-full text-sm"
            min={0}
            max={90}
            step={1}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">حاشیهٔ پایین (mm)</label>
          <input
            type="number"
            value={settings.page.marginBottomMm}
            onChange={(e) => setSettings((prev) => ({
              ...prev,
              page: { ...prev.page, marginBottomMm: Number(e.target.value) },
            }))}
            className="input-field w-full text-sm"
            min={0}
            max={90}
            step={1}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">حاشیهٔ داخل/عطف (mm)</label>
          <input
            type="number"
            value={settings.page.marginInnerMm}
            onChange={(e) => setSettings((prev) => ({
              ...prev,
              page: { ...prev.page, marginInnerMm: Number(e.target.value) },
            }))}
            className="input-field w-full text-sm"
            min={0}
            max={90}
            step={1}
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">حاشیهٔ بیرون/لبه (mm)</label>
          <input
            type="number"
            value={settings.page.marginOuterMm}
            onChange={(e) => setSettings((prev) => ({
              ...prev,
              page: { ...prev.page, marginOuterMm: Number(e.target.value) },
            }))}
            className="input-field w-full text-sm"
            min={0}
            max={90}
            step={1}
          />
        </div>
      </div>

      {/* Body Typography */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">اندازهٔ فونت متن (pt)</label>
        <input
          type="number"
          value={settings.body.fontSizePt}
          onChange={(e) => setSettings((prev) => ({
            ...prev,
            body: { ...prev.body, fontSizePt: Number(e.target.value) },
          }))}
          className="input-field w-full text-sm"
          min={5}
          max={40}
          step={0.5}
        />
      </div>

      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">فاصلهٔ خطوط</label>
        <input
          type="number"
          value={settings.body.lineHeight}
          onChange={(e) => setSettings((prev) => ({
            ...prev,
            body: { ...prev.body, lineHeight: Number(e.target.value) },
          }))}
          className="input-field w-full text-sm"
          min={1}
          max={3.5}
          step={0.05}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleSave}
          className="btn btn-primary flex-1 text-sm"
        >
          <Save className="size-4" />
          {saved ? 'ذخیره شد ✓' : 'ذخیرهٔ پیش‌فرض'}
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="btn btn-secondary text-sm"
        >
          <RotateCcw className="size-4" />
          پیش‌فرض
        </button>
      </div>
    </div>
  )
}
