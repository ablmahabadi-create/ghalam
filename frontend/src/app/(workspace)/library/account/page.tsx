'use client'

import { LogOut, Moon, Sun, UserRound } from 'lucide-react'
import { DocsHeader } from '@/components/docs/docs-header'
import { qBtn } from '@/components/docs/ui'
import { useAuth } from '@/hooks/use-auth'
import { useTheme } from '@/providers/theme-provider'
import { DesignSettingsPanel } from '@/components/settings/design-settings-panel'
import { faNumber } from '@/lib/documents/format'

export default function AccountPage() {
  const { user, logout } = useAuth()
  const { theme, resolvedTheme, setTheme } = useTheme()

  const initials = user?.fullName?.trim().charAt(0) ?? 'ق'

  return (
    <>
      <DocsHeader title="حساب کاربری" subtitle="مشخصات و تنظیمات نمایش میزکار" />

      <main className="mx-auto w-full max-w-[760px] space-y-4 px-4 pb-20 pt-5 sm:px-6 lg:px-9 lg:pb-16">
        <section className="rounded-xl border border-q-line bg-q-surface p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-3 sm:flex-nowrap sm:gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-q-brand-soft text-lg font-extrabold text-q-brand-ink sm:size-14 sm:text-xl">
              {initials}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-[16px] font-extrabold leading-6 text-q-ink sm:text-[17px]">
                {user?.fullName ?? 'کاربر'}
              </h2>
              <p className="mt-0.5 truncate text-[12px] leading-5 text-q-soft" dir="ltr">
                {user?.email ?? '—'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-q-brand-soft px-2.5 py-1 text-[11px] font-semibold text-q-brand-ink">
              <span className="size-1.5 rounded-full bg-q-brand" />
              {user?.isActive === false ? 'غیرفعال' : 'فعال'}
            </span>
          </div>

          <dl className="mt-5 grid gap-2.5 sm:grid-cols-2 sm:gap-3">
            <div className="rounded-lg border border-q-line bg-q-canvas px-3 py-2.5">
              <dt className="text-[10.5px] text-q-faint">نام کاربری</dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-q-ink">{user?.username ?? '—'}</dd>
            </div>
            <div className="rounded-lg border border-q-line bg-q-canvas px-3 py-2.5">
              <dt className="text-[10.5px] text-q-faint">تعداد مجوزهای فعال</dt>
              <dd className="mt-0.5 text-[13px] font-semibold text-q-ink">
                {faNumber(user?.permissions.length ?? 0)}
              </dd>
            </div>
          </dl>

          <div className="mt-3">
            <p className="mb-1.5 text-[10.5px] text-q-faint">نقش‌ها</p>
            <div className="flex flex-wrap gap-1.5">
              {user?.roles.length ? (
                user.roles.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1 rounded-lg border border-q-line bg-q-surface px-2 py-1 text-[11.5px] font-medium text-q-ink"
                  >
                    <UserRound className="size-3 text-q-faint" />
                    {role}
                  </span>
                ))
              ) : (
                <span className="text-[12px] text-q-soft">بدون نقش</span>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-q-line bg-q-surface p-4 sm:p-6">
          <h3 className="text-[14px] font-bold text-q-ink">ظاهر میزکار</h3>
          <p className="mt-1 text-[11.5px] leading-5 text-q-soft">
            حالت نمایش را انتخاب کنید. ویرایشگر و کارت‌ها با همان حالت هم‌رنگ می‌شوند.
          </p>

          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {[
              { value: 'light' as const, label: 'روشن', icon: Sun },
              { value: 'dark' as const, label: 'تاریک', icon: Moon },
              { value: 'system' as const, label: 'هم‌رنگ سیستم', icon: Sun },
            ].map((option) => {
              const Icon = option.icon
              const active = theme === option.value

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setTheme(option.value)}
                  className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-[12.5px] font-medium transition ${
                    active
                      ? 'border-q-brand bg-q-brand-soft text-q-brand-ink'
                      : 'border-q-line bg-q-surface text-q-soft hover:bg-q-hover'
                  }`}
                >
                  <Icon className="size-4" />
                  {option.label}
                </button>
              )
            })}
          </div>

          <p className="mt-2 text-[11px] text-q-faint">
            حالت فعال در این نشست: {resolvedTheme === 'dark' ? 'تاریک' : 'روشن'}
          </p>
        </section>

        <section className="rounded-xl border border-q-line bg-q-surface p-4 sm:p-6">
          <h3 className="text-[14px] font-bold text-q-ink">تنظیمات طراحی رابط کاربری</h3>
          <p className="mt-1 text-[11.5px] leading-5 text-q-soft">
            فونت، اندازهٔ متن، فاصلهٔ خط‌ها، گردی گوشه‌ها، عمق سایه و فاصلهٔ حروف را تغییر دهید. تغییرات بلافاصله اعمال و ذخیره می‌شوند.
          </p>
          <div className="mt-3">
            <DesignSettingsPanel />
          </div>
        </section>

        <section className="rounded-xl border border-q-line bg-q-surface p-4 sm:p-6">
          <h3 className="text-[14px] font-bold text-q-ink">خروج از حساب</h3>
          <p className="mt-1 text-[11.5px] leading-5 text-q-soft">
            با خروج، توکن‌های نشست از مرورگر پاک می‌شوند و برای ادامه باید دوباره وارد شوید.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className={`mt-3 ${qBtn.outline} !text-[var(--q-correctness)] hover:!border-[var(--q-correctness)]`}
          >
            <LogOut className="size-4" />
            خروج از حساب
          </button>
        </section>
      </main>
    </>
  )
}
