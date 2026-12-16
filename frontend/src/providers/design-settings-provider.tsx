'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type DesignFont = 'vazirmatn' | 'noto-naskh' | 'amiri' | 'markazi' | 'system'
export type DesignRadius = 'sm' | 'md' | 'lg' | 'xl'
export type DesignShadow = 'sm' | 'md' | 'lg' | 'xl'

export interface DesignSettings {
  fontFamily: DesignFont
  fontSize: number
  lineHeight: number
  borderRadius: DesignRadius
  shadowDepth: DesignShadow
  letterSpacing: number
}

const STORAGE_KEY = 'qalam-design-settings'

const DEFAULT_SETTINGS: DesignSettings = {
  fontFamily: 'vazirmatn',
  fontSize: 16,
  lineHeight: 1.7,
  borderRadius: 'md',
  shadowDepth: 'md',
  letterSpacing: -0.011,
}

const FONT_MAP: Record<DesignFont, string> = {
  vazirmatn: "'Vazirmatn', system-ui, sans-serif",
  'noto-naskh': "'Noto Naskh Arabic', system-ui, serif",
  amiri: "'Amiri', system-ui, serif",
  markazi: "'Markazi Text', system-ui, serif",
  system: "system-ui, -apple-system, 'Segoe UI', sans-serif",
}

const RADIUS_MAP: Record<DesignRadius, string> = {
  sm: '4px',
  md: '8px',
  lg: '12px',
  xl: '16px',
}

const SHADOW_MAP: Record<DesignShadow, string> = {
  sm: '0 1px 2px rgba(0,0,0,0.05)',
  md: '0 4px 6px rgba(0,0,0,0.1)',
  lg: '0 10px 15px rgba(0,0,0,0.1)',
  xl: '0 20px 25px rgba(0,0,0,0.15)',
}

interface DesignSettingsContextValue {
  settings: DesignSettings
  updateSettings: (partial: Partial<DesignSettings>) => void
  resetSettings: () => void
  fontCss: string
}

const DesignSettingsContext = createContext<DesignSettingsContextValue | null>(null)

function applyDesignSettings(settings: DesignSettings): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.style.setProperty('--uipm-font-heading', FONT_MAP[settings.fontFamily])
  root.style.setProperty('--uipm-font-body', FONT_MAP[settings.fontFamily])
  root.style.setProperty('--uipm-font-size-base', `${settings.fontSize}px`)
  root.style.setProperty('--uipm-line-height', String(settings.lineHeight))
  root.style.setProperty('--uipm-radius-md', RADIUS_MAP[settings.borderRadius])
  root.style.setProperty('--uipm-shadow-md', SHADOW_MAP[settings.shadowDepth])
  root.style.setProperty('--uipm-letter-spacing', `${settings.letterSpacing}em`)
  root.style.fontFamily = FONT_MAP[settings.fontFamily]
}

export function DesignSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<DesignSettings>(DEFAULT_SETTINGS)

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<DesignSettings>
        const merged = { ...DEFAULT_SETTINGS, ...parsed }
        setSettings(merged)
        applyDesignSettings(merged)
      } else {
        applyDesignSettings(DEFAULT_SETTINGS)
      }
    } catch {
      applyDesignSettings(DEFAULT_SETTINGS)
    }
  }, [])

  const updateSettings = useCallback((partial: Partial<DesignSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      applyDesignSettings(next)
      return next
    })
  }, [])

  const resetSettings = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setSettings(DEFAULT_SETTINGS)
    applyDesignSettings(DEFAULT_SETTINGS)
  }, [])

  const fontCss = FONT_MAP[settings.fontFamily]

  const value = useMemo<DesignSettingsContextValue>(
    () => ({ settings, updateSettings, resetSettings, fontCss }),
    [settings, updateSettings, resetSettings, fontCss],
  )

  return (
    <DesignSettingsContext.Provider value={value}>
      {children}
    </DesignSettingsContext.Provider>
  )
}

export function useDesignSettings(): DesignSettingsContextValue {
  const context = useContext(DesignSettingsContext)
  if (!context) {
    throw new Error('useDesignSettings باید درون DesignSettingsProvider استفاده شود.')
  }
  return context
}
