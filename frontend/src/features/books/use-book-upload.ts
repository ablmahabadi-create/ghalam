'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { uploadBook } from '@/lib/api/books'

/**
 * بارگذاری کتاب و هدایت خودکار به ویرایشگر همان کتاب.
 * خطاها به‌صورت پیام فارسی در رابط کاربری نمایش داده می‌شوند.
 */
export function useBookUpload() {
  const router = useRouter()
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => setError(null), 5000)
    return () => clearTimeout(timer)
  }, [error])

  const uploadAndOpen = useCallback(
    async (file: File) => {
      if (uploading) return
      setUploading(true)
      try {
        const created = await uploadBook(file)
        router.push(`/editor/${created.id}`)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'بارگذاری کتاب ناموفق بود.')
      } finally {
        if (mounted.current) setUploading(false)
      }
    },
    [router, uploading],
  )

  const clearError = useCallback(() => setError(null), [])

  return { uploading, error, clearError, uploadAndOpen }
}

/** نوع MIME هر پسوند؛ انتخاب‌گر فایل موبایل بعضی پسوندها را تنها با MIME نشان می‌دهد. */
const MIME_BY_EXTENSION: Record<string, string> = {
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}

export function expandAccept(accept: string): string {
  const parts = accept.split(',').map((part) => part.trim()).filter(Boolean)
  const values = new Set(parts)
  for (const part of parts) {
    const mime = MIME_BY_EXTENSION[part.toLowerCase()]
    if (mime) values.add(mime)
  }
  return Array.from(values).join(',')
}

/** ورودی فایل پایدار و نامرئی، به‌ازای هر accept. */
const fileInputs = new Map<string, HTMLInputElement>()

function getFileInput(accept: string): HTMLInputElement {
  const expanded = expandAccept(accept)
  const cached = fileInputs.get(expanded)
  if (cached?.isConnected) return cached

  const input = document.createElement('input')
  input.type = 'file'
  input.accept = expanded
  input.tabIndex = -1
  input.setAttribute('aria-hidden', 'true')
  // روی صفحه و با اندازهٔ ۱ پیکسل می‌ماند؛ ورودیِ خارج از صفحه یا display:none
  // در برخی مرورگرهای موبایل کلیک برنامه‌ای را نادیده می‌گیرند.
  input.style.cssText =
    'position:fixed;top:0;inset-inline-start:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0;padding:0;margin:0;'
  document.body.appendChild(input)
  fileInputs.set(expanded, input)
  return input
}

/**
 * بازکردن پنجرهٔ انتخاب فایل با پسوندهای مجاز.
 * ورودی یک‌بار ساخته و در صفحه نگه داشته می‌شود؛ ساختن و حذف دوبارهٔ آن در همان
 * کلیک، روی مرورگرهای موبایل باز شدن پنجره را نامطمئن می‌کند.
 */
export function pickFile(accept: string, onPick: (file: File) => void): void {
  const input = getFileInput(accept)
  input.value = ''
  input.onchange = () => {
    const file = input.files?.[0]
    input.value = ''
    if (file) onPick(file)
  }
  input.click()
}
