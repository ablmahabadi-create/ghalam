'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { changePasswordRequest } from '@/lib/api/auth'
import { ApiError } from '@/lib/api/client'
import { useAuth } from '@/hooks/use-auth'

export default function ChangePasswordPage() {
  const router = useRouter()
  const { user, refreshUser, logout } = useAuth()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (newPassword.length < 12) {
      setError('رمز جدید باید دست‌کم ۱۲ نویسه باشد.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('تکرار رمز جدید یکسان نیست.')
      return
    }

    setSaving(true)
    try {
      await changePasswordRequest(currentPassword, newPassword)
      await refreshUser()
      router.replace('/')
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'تغییر رمز انجام نشد.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background p-6" dir="rtl">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <h1 className="text-2xl font-semibold">تغییر رمز عبور</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {user?.mustChangePassword
            ? 'برای امنیت حساب، رمز اولیه را پیش از ادامه تغییر دهید.'
            : 'برای تغییر رمز، رمز فعلی و رمز جدید را وارد کنید.'}
        </p>
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <label className="block text-sm font-medium">
            رمز فعلی
            <input required autoComplete="current-password" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="block text-sm font-medium">
            رمز جدید
            <input required minLength={12} maxLength={128} autoComplete="new-password" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="block text-sm font-medium">
            تکرار رمز جدید
            <input required minLength={12} maxLength={128} autoComplete="new-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <button disabled={saving} className="w-full rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground disabled:opacity-60">
            {saving ? 'در حال ذخیره…' : 'ثبت رمز جدید'}
          </button>
          {!user?.mustChangePassword && <button type="button" onClick={() => void logout()} className="w-full rounded-lg border border-border px-4 py-2">خروج</button>}
        </form>
      </section>
    </main>
  )
}
