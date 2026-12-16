'use client'

import { useDesignSettings } from '@/providers/design-settings-provider'

const FONTS: { value: string; label: string }[] = [
  { value: 'vazirmatn', label: 'وزیرمتن' },
  { value: 'noto-naskh', label: 'نوتو نسخ' },
  { value: 'amiri', label: 'امیری' },
  { value: 'markazi', label: 'مرکزی' },
  { value: 'system', label: 'سیستم' },
]

const RADIUSES: { value: string; label: string }[] = [
  { value: 'sm', label: 'کوچک' },
  { value: 'md', label: 'متوسط' },
  { value: 'lg', label: 'بزرگ' },
  { value: 'xl', label: 'خیلی بزرگ' },
]

const SHADOWS: { value: string; label: string }[] = [
  { value: 'sm', label: 'سبک' },
  { value: 'md', label: 'متوسط' },
  { value: 'lg', label: 'عمیق' },
  { value: 'xl', label: 'خیلی عمیق' },
]

export function DesignSettingsPanel() {
  const { settings, updateSettings, resetSettings } = useDesignSettings()

  return (
    <div className="space-y-4 p-4">
      <h3 className="text-sm font-semibold text-foreground">تنظیمات طراحی</h3>

      {/* Font Family */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">فونت</label>
        <select
          value={settings.fontFamily}
          onChange={(e) => updateSettings({ fontFamily: e.target.value as any })}
          className="input-field w-full text-sm"
        >
          {FONTS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {/* Font Size */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">
          اندازهٔ فونت: {settings.fontSize}px
        </label>
        <input
          type="range"
          min={12}
          max={24}
          step={1}
          value={settings.fontSize}
          onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
          className="w-full"
        />
      </div>

      {/* Line Height */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">
          ارتفاع خط: {settings.lineHeight.toFixed(2)}
        </label>
        <input
          type="range"
          min={1.2}
          max={2.5}
          step={0.05}
          value={settings.lineHeight}
          onChange={(e) => updateSettings({ lineHeight: Number(e.target.value) })}
          className="w-full"
        />
      </div>

      {/* Border Radius */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">گردی گوشه‌ها</label>
        <select
          value={settings.borderRadius}
          onChange={(e) => updateSettings({ borderRadius: e.target.value as any })}
          className="input-field w-full text-sm"
        >
          {RADIUSES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {/* Shadow Depth */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">عمق سایه</label>
        <select
          value={settings.shadowDepth}
          onChange={(e) => updateSettings({ shadowDepth: e.target.value as any })}
          className="input-field w-full text-sm"
        >
          {SHADOWS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {/* Letter Spacing */}
      <div className="space-y-1">
        <label className="text-xs text-muted-foreground">
          فاصلهٔ حروف: {settings.letterSpacing.toFixed(3)}em
        </label>
        <input
          type="range"
          min={-0.05}
          max={0.1}
          step={0.001}
          value={settings.letterSpacing}
          onChange={(e) => updateSettings({ letterSpacing: Number(e.target.value) })}
          className="w-full"
        />
      </div>

      <button
        type="button"
        onClick={resetSettings}
        className="btn btn-secondary w-full text-sm"
      >
        بازنشانی به پیش‌فرض
      </button>
    </div>
  )
}
