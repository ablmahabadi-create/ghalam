import type { ReactNode } from 'react'
import { RequirePermission } from '@/components/guards/require-permission'
import { AdminShell } from '@/components/layout/admin-shell'
import { PERMISSIONS } from '@/lib/constants'

/**
 * لایهٔ اختصاصی «پنل مدیریت»: از پنل سایت کاملاً جدا است؛
 * ورود برای همه، اما مشاهده تنها با مجوز «Admin.Access».
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequirePermission permission={PERMISSIONS.adminAccess}>
      <AdminShell>{children}</AdminShell>
    </RequirePermission>
  )
}
