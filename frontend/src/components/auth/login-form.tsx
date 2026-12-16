'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Eye, EyeOff, LoaderCircle } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { ROUTES } from '@/lib/constants'

/** فقط مسیرهای داخلی و نسبی به‌عنوان مقصد بازگشت پذیرفته می‌شوند. */
function safeNextPath(raw: string | null): string {
  if (!raw) return ROUTES.home
  const decoded = decodeURIComponent(raw)
  if (!decoded.startsWith('/') || decoded.startsWith('//')) return ROUTES.home
  return decoded
}

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { login } = useAuth()

  const [usernameOrEmail, setUsernameOrEmail] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await login(usernameOrEmail.trim(), password)
      router.replace(safeNextPath(searchParams.get('next')))
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ورود ناموفق بود. دوباره تلاش کنید.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const canSubmit = usernameOrEmail.trim().length > 0 && password.length > 0 && !isSubmitting

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
      <div className="space-y-1 text-center">
        <h1 className="text-[22px] font-extrabold tracking-tight text-foreground sm:text-2xl">
          ورود به سامانه
        </h1>
        <p className="text-[13px] leading-6 text-muted-foreground">
          برای ادامه وارد حساب کاربری خود شوید
        </p>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="space-y-1.5">
        <label htmlFor="usernameOrEmail" className="block text-[13px] font-medium text-foreground">
          نام کاربری یا ایمیل
        </label>
        <Input
          id="usernameOrEmail"
          dir="ltr"
          autoComplete="username"
          placeholder="admin"
          value={usernameOrEmail}
          onChange={(event) => setUsernameOrEmail(event.target.value)}
          required
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className="block text-[13px] font-medium text-foreground">
            رمز عبور
          </label>
          <Link
            href={ROUTES.forgotPassword}
            className="text-xs font-semibold text-primary hover:opacity-80"
          >
            فراموشی رمز؟
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            dir="ltr"
            autoComplete="current-password"
            type={passwordVisible ? 'text' : 'password'}
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            className="pl-10"
          />
          <button
            type="button"
            onClick={() => setPasswordVisible((visible) => !visible)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
            aria-label={passwordVisible ? 'پنهان‌کردن رمز' : 'نمایش رمز'}
          >
            {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      <Button type="submit" size="lg" className="w-full" disabled={!canSubmit}>
        {isSubmitting && <LoaderCircle className="h-4 w-4 animate-spin" />}
        {isSubmitting ? 'در حال ورود…' : 'ورود به سامانه'}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        دسترسی شما بر اساس نقش و مجوزهای پویا تعیین می‌شود
      </p>
    </form>
  )
}
