import { Suspense } from 'react'
import { LoginForm } from '@/components/auth/login-form'
import { FullScreenLoader } from '@/components/ui/spinner'

export default function LoginPage() {
  return (
    <Suspense fallback={<FullScreenLoader label="در حال بارگذاری…" />}>
      <LoginForm />
    </Suspense>
  )
}
