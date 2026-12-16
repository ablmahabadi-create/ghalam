import { redirect } from 'next/navigation'
import { ROUTES } from '@/lib/constants'

/**
 * ریشهٔ سایت: کاربر واردشده به پنل سایت (ویراستار) هدایت می‌شود؛
 * پنل مدیریت مسیر مستقل /admin را دارد و با این صفحه کاری ندارد.
 */
export default function HomeRedirect() {
  redirect(ROUTES.siteHome)
}
