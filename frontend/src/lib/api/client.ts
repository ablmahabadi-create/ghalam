import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from 'axios'
import type { ApiResponse } from '@/types/api'
import { ROUTES } from '@/lib/constants'

/*
 * تمام درخواست‌های مرورگر به BFF هم‌منشأ Next.js می‌روند.
 * توکن‌ها فقط در کوکی HttpOnly هستند و JavaScript به آن‌ها دسترسی ندارد.
 */
export const API_BASE_URL = ''

interface RetriableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

function redirectToLogin(): void {
  if (typeof window === 'undefined') return
  if (window.location.pathname.startsWith(ROUTES.login)) return
  window.location.replace(ROUTES.login)
}

export const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// فقط یک تمدید نشست برای درخواست‌های هم‌زمان ۴۰۱ اجرا می‌شود.
let refreshPromise: Promise<boolean> | null = null

async function refreshSession(): Promise<boolean> {
  try {
    const response = await axios.post<ApiResponse<null>>(
      '/api/auth/refresh',
      {},
      { withCredentials: true },
    )
    return response.data.success
  } catch {
    return false
  }
}

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableRequestConfig | undefined
    const status = error.response?.status
    const isAuthEndpoint = original?.url?.includes('/api/auth/') ?? false

    if (status === 401 && original && !original._retried && !isAuthEndpoint) {
      original._retried = true

      if (!refreshPromise) {
        refreshPromise = refreshSession().finally(() => {
          refreshPromise = null
        })
      }

      if (await refreshPromise) {
        return axiosInstance(original)
      }

      redirectToLogin()
    }

    return Promise.reject(error)
  },
)

/** استخراج پیام خطای فارسی از پاسخ سرور. */
function extractErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as ApiResponse | undefined
    if (body?.message) return body.message
    if (body?.errors && body.errors.length > 0) return body.errors.join(' | ')
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

/** گزینه‌های عمومی درخواست. */
interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  body?: unknown
  timeout?: number
  headers?: Record<string, string>
  responseType?: 'json' | 'blob'
  fallbackMessage?: string
  /** آیا بررسی null بودن data ضروری است (پیش‌فرض: true برای GET، false برای POST/PUT/DELETE). */
  requireData?: boolean
}

/**
 * پوشش عمومی درخواست: فراخوانی axios، بررسی موفقیت پاسخ، تبدیل خطا به پیام فارسی.
 * همهٔ توابع کمکی (apiGet, apiPost, ...) از این تابع استفاده می‌کنند.
 */
export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
  }
}

async function apiRequest<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    timeout,
    headers,
    responseType = 'json',
    fallbackMessage = 'خطا در دریافت اطلاعات',
    requireData,
  } = options

  const checkData = requireData ?? (method === 'GET')

  try {
    const config: AxiosRequestConfig = {
      method,
      url,
      data: body,
      responseType,
      ...(timeout ? { timeout } : {}),
      ...(headers ? { headers } : {}),
    }

    const response = await axiosInstance.request<ApiResponse<T> | Blob>(config)

    if (responseType === 'blob') {
      return response.data as T
    }

    const payload = response.data as ApiResponse<T>
    if (!payload.success) {
      throw new Error(payload.message ?? fallbackMessage)
    }
    if (checkData && payload.data == null) {
      throw new Error(payload.message ?? fallbackMessage)
    }
    return payload.data as T
  } catch (error) {
    throw new ApiError(extractErrorMessage(error, fallbackMessage), axios.isAxiosError(error) ? error.response?.status : undefined)
  }
}

/** درخواست GET؛ داده موفق را بازمی‌گرداند و در شکست خطای فارسی پرتاب می‌کند. */
export async function apiGet<T>(url: string): Promise<T> {
  return apiRequest<T>(url, { method: 'GET', fallbackMessage: 'خطا در دریافت اطلاعات' })
}

/** GET که در آن «داده‌ای وجود ندارد» (null) پاسخ معتبر است. */
export async function apiGetOptional<T>(url: string): Promise<T | null> {
  return apiRequest<T | null>(url, { method: 'GET', fallbackMessage: 'خطا در دریافت اطلاعات', requireData: false })
}

/** درخواست POST. */
export async function apiPost<T = unknown>(url: string, body?: unknown): Promise<T> {
  return apiRequest<T>(url, { method: 'POST', body, fallbackMessage: 'عملیات ناموفق بود', requireData: false })
}

/** درخواست PUT. */
export async function apiPut<T = unknown>(url: string, body?: unknown): Promise<T> {
  return apiRequest<T>(url, { method: 'PUT', body, fallbackMessage: 'عملیات ناموفق بود', requireData: false })
}

/**
 * ثبت بهترین‌تلاش هنگام بستن صفحه با `keepalive`؛ خطا آگاهانه نادیده گرفته می‌شود
 * چون کاربر در حال ترک صفحه است و نمایش خطا معنایی ندارد.
 */
export function apiPutKeepalive(url: string, body: unknown): void {
  if (typeof fetch !== 'function') return
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  try {
    void fetch(`${API_BASE_URL}${url}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => undefined)
  } catch {
    // مرورگر ممکن است هنگام بستن صفحه درخواست را نپذیرد.
  }
}

/** درخواست DELETE. */
export async function apiDelete<T = unknown>(url: string): Promise<T> {
  return apiRequest<T>(url, { method: 'DELETE', fallbackMessage: 'عملیات ناموفق بود', requireData: false })
}

/** بارگذاری فایل به‌صورت multipart/form-data. */
export async function apiUpload<T>(url: string, formData: FormData): Promise<T> {
  return apiRequest<T>(url, {
    method: 'POST',
    body: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 60000,
    fallbackMessage: 'بارگذاری ناموفق بود',
    requireData: false,
  })
}

/** دریافت فایل دودویی همراه نام پیشنهادی سرور. */
export async function apiDownload(
  url: string,
  fallbackName: string,
): Promise<{ blob: Blob; fileName: string }> {
  try {
    const response = await axiosInstance.get<Blob>(url, {
      responseType: 'blob',
      timeout: 60000,
    })
    const disposition = response.headers['content-disposition'] as string | undefined
    let fileName = fallbackName

    if (disposition) {
      const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition)
      const plain = /filename="?([^";]+)"?/i.exec(disposition)
      const raw = utf8?.[1] ?? plain?.[1]
      if (raw) fileName = decodeURIComponent(raw)
    }

    return { blob: response.data, fileName }
  } catch (error) {
    // Axios returns even JSON error responses as a Blob for file downloads.
    // Decode a small JSON error so the user sees why an export was refused.
    if (axios.isAxiosError(error)) {
      const data: unknown = error.response?.data
      if (data instanceof Blob && data.size <= 65536 && data.type.toLowerCase().includes('json')) {
        try {
          const body: unknown = JSON.parse(await data.text())
          if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
            throw new ApiError(body.message, error.response?.status)
          }
        } catch (cause) {
          if (cause instanceof ApiError) throw cause
        }
      }
    }
    throw new ApiError(extractErrorMessage(error, 'دریافت فایل ناموفق بود'), axios.isAxiosError(error) ? error.response?.status : undefined)
  }
}

/** ذخیرهٔ Blob در سیستم کاربر. */
export function saveBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 2000)
}
