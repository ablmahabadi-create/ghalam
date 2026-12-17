// Pure helpers for the shared admin form (ADM-042).

export type FieldRule =
  | { type: 'required'; message?: string }
  | { type: 'minLength'; value: number; message?: string }
  | { type: 'maxLength'; value: number; message?: string }
  | { type: 'pattern'; value: RegExp; message?: string }
  | { type: 'email'; message?: string }
  | { type: 'custom'; validate: (value: unknown) => string | null }

export interface FieldSchema {
  rules: FieldRule[]
}

export type FormSchema = Record<string, FieldSchema>

export type FormErrors = Record<string, string>

export type FormValues = Record<string, unknown>

const DEFAULT_REQUIRED = 'این فیلد الزامی است'
const DEFAULT_EMAIL = 'ایمیل نامعتبر است'

export function validateField(value: unknown, schema: FieldSchema | undefined): string | null {
  if (!schema) return null
  for (const rule of schema.rules) {
    switch (rule.type) {
      case 'required': {
        const empty =
          value === null ||
          value === undefined ||
          (typeof value === 'string' && value.trim() === '') ||
          (Array.isArray(value) && value.length === 0)
        if (empty) return rule.message ?? DEFAULT_REQUIRED
        break
      }
      case 'minLength': {
        const len = typeof value === 'string' ? value.trim().length : Array.isArray(value) ? value.length : 0
        if (len < rule.value) return rule.message ?? `حداقل ${rule.value} کاراکتر`
        break
      }
      case 'maxLength': {
        const len = typeof value === 'string' ? value.length : Array.isArray(value) ? value.length : 0
        if (len > rule.value) return rule.message ?? `حداکثر ${rule.value} کاراکتر`
        break
      }
      case 'pattern': {
        if (typeof value === 'string' && value !== '' && !rule.value.test(value)) {
          return rule.message ?? 'فرمت نامعتبر است'
        }
        break
      }
      case 'email': {
        if (typeof value === 'string' && value !== '') {
          const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
          if (!ok) return rule.message ?? DEFAULT_EMAIL
        }
        break
      }
      case 'custom': {
        const msg = rule.validate(value)
        if (msg) return msg
        break
      }
    }
  }
  return null
}

export function validateForm(values: FormValues, schema: FormSchema): FormErrors {
  const errors: FormErrors = {}
  for (const [key, fieldSchema] of Object.entries(schema)) {
    const msg = validateField(values[key], fieldSchema)
    if (msg) errors[key] = msg
  }
  return errors
}

export function hasErrors(errors: FormErrors): boolean {
  return Object.keys(errors).length > 0
}

// Parse server-side error response into field errors.
// Supports: { errors: { field: string[] } }, { fieldErrors: {...} }, { message }, or plain string.
export function parseServerErrors(payload: unknown): { fieldErrors: FormErrors; formError: string | null } {
  const fieldErrors: FormErrors = {}
  let formError: string | null = null

  if (payload === null || payload === undefined) return { fieldErrors, formError }

  if (typeof payload === 'string') {
    formError = payload
    return { fieldErrors, formError }
  }

  if (typeof payload !== 'object') {
    formError = String(payload)
    return { fieldErrors, formError }
  }

  const obj = payload as Record<string, unknown>

  // ASP.NET-style: { errors: { Field: ["msg"] } }
  if (obj.errors && typeof obj.errors === 'object' && !Array.isArray(obj.errors)) {
    for (const [k, v] of Object.entries(obj.errors as Record<string, unknown>)) {
      const msg = Array.isArray(v) ? v.join('، ') : String(v)
      fieldErrors[k] = msg
    }
  }
  // fieldErrors
  if (obj.fieldErrors && typeof obj.fieldErrors === 'object' && !Array.isArray(obj.fieldErrors)) {
    for (const [k, v] of Object.entries(obj.fieldErrors as Record<string, unknown>)) {
      fieldErrors[k] = Array.isArray(v) ? v.join('، ') : String(v)
    }
  }
  // ProblemDetails: { title, detail }
  if (typeof obj.detail === 'string' && Object.keys(fieldErrors).length === 0) {
    formError = obj.detail
  }
  if (typeof obj.title === 'string' && !formError && Object.keys(fieldErrors).length === 0) {
    formError = obj.title
  }
  if (typeof obj.message === 'string' && Object.keys(fieldErrors).length === 0 && !formError) {
    formError = obj.message
  }
  // conflict (409) hint
  if (typeof obj.code === 'string' && !formError && Object.keys(fieldErrors).length === 0) {
    formError = obj.code
  }

  return { fieldErrors, formError }
}

export function isDirty(initial: FormValues, current: FormValues): boolean {
  const keys = new Set([...Object.keys(initial), ...Object.keys(current)])
  for (const k of keys) {
    if (JSON.stringify(initial[k]) !== JSON.stringify(current[k])) return true
  }
  return false
}

// HTTP status classification for form submission.
export function classifyStatus(status: number): 'validation' | 'conflict' | 'network' | 'server' | 'ok' {
  if (status >= 200 && status < 300) return 'ok'
  if (status === 409) return 'conflict'
  if (status === 400 || status === 422) return 'validation'
  if (status === 0) return 'network'
  return 'server'
}
