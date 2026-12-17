'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Modal } from '@/components/ui/modal'
import { Spinner } from '@/components/ui/spinner'
import { ApiError } from '@/lib/api/client'
import {
  validateForm,
  hasErrors,
  parseServerErrors,
  isDirty,
  classifyStatus,
  type FormErrors,
  type FormSchema,
  type FormValues,
} from '@/lib/admin/form-validation'
import { cn } from '@/lib/utils'

export type FormStatus = 'idle' | 'submitting' | 'success' | 'error'

export interface FormContext {
  values: FormValues
  errors: FormErrors
  formError: string | null
  pending: boolean
  status: FormStatus
  setValue: (key: string, value: unknown) => void
  setFieldError: (key: string, message: string | null) => void
  reset: () => void
}

export interface SharedFormProps {
  initialValues: FormValues
  schema?: FormSchema
  onSubmit: (values: FormValues) => Promise<void>
  submitLabel?: string
  sensitive?: boolean
  confirmMessage?: string
  successMessage?: string
  children: (ctx: FormContext) => ReactNode
  className?: string
}

export function SharedForm({
  initialValues,
  schema = {},
  onSubmit,
  submitLabel = 'ذخیره',
  sensitive = false,
  confirmMessage = 'آیا از انجام این عملیات حساس اطمینان دارید؟',
  successMessage,
  children,
  className,
}: SharedFormProps) {
  const [values, setValues] = useState<FormValues>({ ...initialValues })
  const [initial, setInitial] = useState<FormValues>({ ...initialValues })
  const [errors, setErrors] = useState<FormErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState<FormStatus>('idle')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const dirty = isDirty(initial, values)

  // unsaved changes warning
  useEffect(() => {
    if (!dirty || pending) return
    function handler(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty, pending])

  const setValue = useCallback((key: string, value: unknown) => {
    setValues((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setFormError(null)
    setStatus('idle')
  }, [])

  const setFieldError = useCallback((key: string, message: string | null) => {
    setErrors((prev) => {
      const next = { ...prev }
      if (message === null) delete next[key]
      else next[key] = message
      return next
    })
  }, [])

  const reset = useCallback(() => {
    setValues({ ...initial })
    setErrors({})
    setFormError(null)
    setStatus('idle')
  }, [initial])

  const runSubmit = useCallback(async () => {
    setFormError(null)
    const clientErrors = validateForm(values, schema)
    if (hasErrors(clientErrors)) {
      setErrors(clientErrors)
      setStatus('error')
      return
    }
    setPending(true)
    setStatus('submitting')
    try {
      await onSubmit(values)
      setStatus('success')
      setInitial({ ...values })
      setErrors({})
    } catch (err) {
      const status = err instanceof ApiError ? err.status ?? 0 : 0
      const payload = err instanceof ApiError ? null : (err as any)?.response?.data
      // try to parse from message body if available
      let parsed = { fieldErrors: {} as FormErrors, formError: null as string | null }
      if (payload) parsed = parseServerErrors(payload)
      else if (err instanceof Error) parsed = parseServerErrors(err.message)
      if (Object.keys(parsed.fieldErrors).length > 0) setErrors(parsed.fieldErrors)
      const msg = parsed.formError ?? (err instanceof Error ? err.message : 'خطا در ارسال فرم')
      setFormError(msg)
      const cls = classifyStatus(status)
      if (cls === 'network') setFormError('خطای شبکه: لطفاً دوباره تلاش کنید')
      setStatus('error')
    } finally {
      setPending(false)
    }
  }, [values, schema, onSubmit])

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (pending) return
      if (sensitive) {
        setConfirmOpen(true)
        return
      }
      await runSubmit()
    },
    [pending, sensitive, runSubmit],
  )

  const ctx: FormContext = { values, errors, formError, pending, status, setValue, setFieldError, reset }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className={cn('space-y-4', className)}>
      {children(ctx)}

      {formError && (
        <Alert variant="error" className="flex items-center justify-between">
          <span>{formError}</span>
          <button type="button" onClick={() => setFormError(null)} aria-label="بستن">
            <span className="text-xs">×</span>
          </button>
        </Alert>
      )}

      {status === 'success' && successMessage && (
        <Alert variant="success">
          <span>{successMessage}</span>
        </Alert>
      )}

      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" disabled={pending}>
          {pending && <LoaderCircle className="size-4 animate-spin" />}
          {submitLabel}
        </Button>
        {status === 'error' && (
          <Button type="button" variant="secondary" onClick={() => void runSubmit()} disabled={pending}>
            تلاش مجدد
          </Button>
        )}
      </div>

      {pending && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Spinner className="size-4" />
          در حال ارسال...
        </div>
      )}

      {confirmOpen && (
        <Modal title="تأیید عملیات" onClose={() => setConfirmOpen(false)}>
          <p className="text-sm text-muted-foreground">{confirmMessage}</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={pending}>
              انصراف
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmOpen(false)
                void runSubmit()
              }}
              disabled={pending}
            >
              تأیید
            </Button>
          </div>
        </Modal>
      )}
    </form>
  )
}

// Helper to bind a field value.
export function fieldProps(ctx: FormContext, key: string) {
  return {
    value: ctx.values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      ctx.setValue(key, e.target.value),
    error: ctx.errors[key],
  }
}
