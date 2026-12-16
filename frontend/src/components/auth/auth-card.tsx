import type { ReactNode } from 'react'
import { Card, CardContent } from '@/components/ui/card'

/** پوسته دوستونی صفحات احراز هویت با پنل برند. */
export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-10 sm:px-6 lg:p-10">
        <Card className="w-full max-w-[400px] rounded-2xl fade-in-up">
          <CardContent className="p-5 sm:p-7">{children}</CardContent>
        </Card>
      </div>

      <div className="relative hidden overflow-hidden bg-gradient-to-br from-blue-600 via-primary to-violet-600 lg:block">
        <div className="absolute inset-0 opacity-20 [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:22px_22px]" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="text-2xl font-extrabold tracking-tight">قلم آخر</div>
          <div className="space-y-3">
            <h2 className="max-w-sm text-[2rem] font-extrabold leading-[1.35] tracking-tight">
              دسترسی امن به پنل مدیریت
            </h2>
            <p className="max-w-sm text-sm leading-7 text-blue-100">
              دروازه احراز هویت مبتنی بر نقش و مجوز؛ دسترسی هر کاربر بر اساس نقش‌ها و مجوزهای
              دریافتی از سرور کنترل می‌شود.
            </p>
          </div>
          <p className="text-xs text-blue-200">سامانه مدیریت قلم آخر</p>
        </div>
      </div>
    </div>
  )
}
