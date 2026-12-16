import { BUILTIN_TEMPLATES } from './builtin-templates'
import type { BookTemplate } from './template-types'

const STORAGE_KEY = 'qalam-custom-templates'

export function loadCustomTemplates(): BookTemplate[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isBookTemplate).map((template) => ({ ...template, isBuiltIn: false }))
  } catch {
    return []
  }
}

export function loadAllTemplates(): BookTemplate[] {
  return [...BUILTIN_TEMPLATES, ...loadCustomTemplates()]
}

export function saveCustomTemplate(template: BookTemplate): void {
  if (typeof window === 'undefined') throw new Error('ذخیره قالب فقط در مرورگر در دسترس است.')
  const current = loadCustomTemplates().filter((item) => item.id !== template.id)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...current, { ...template, isBuiltIn: false }]))
  } catch (error) {
    throw new Error(error instanceof Error ? `ذخیره قالب ناموفق بود: ${error.message}` : 'ذخیره قالب ناموفق بود.')
  }
}

export function deleteCustomTemplate(id: string): void {
  if (typeof window === 'undefined') throw new Error('حذف قالب فقط در مرورگر در دسترس است.')
  const template = loadAllTemplates().find((item) => item.id === id)
  if (!template || template.isBuiltIn) throw new Error('قالب پیش‌فرض یا ناموجود قابل حذف نیست.')
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(loadCustomTemplates().filter((item) => item.id !== id)))
}

export function updateCustomTemplate(id: string, updates: Partial<BookTemplate>): void {
  const existing = loadCustomTemplates().find((item) => item.id === id)
  if (!existing) throw new Error('قالب سفارشی پیدا نشد.')
  saveCustomTemplate({ ...existing, ...updates, id, isBuiltIn: false, updatedAt: new Date().toISOString() })
}

export function findTemplateById(id: string): BookTemplate | undefined {
  return loadAllTemplates().find((template) => template.id === id)
}

function isBookTemplate(value: unknown): value is BookTemplate {
  if (!value || typeof value !== 'object') return false
  const template = value as Partial<BookTemplate>
  return typeof template.id === 'string' && typeof template.name === 'string' &&
    typeof template.language === 'string' && typeof template.bookType === 'string' &&
    typeof template.bookSize === 'string' && typeof template.pageWidth === 'number' &&
    typeof template.pageHeight === 'number' && !!template.styles?.body && !!template.rules
}
