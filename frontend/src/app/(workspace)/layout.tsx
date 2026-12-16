import type { ReactNode } from 'react'
import { RequirePermission } from '@/components/guards/require-permission'
import { DocsShell } from '@/components/docs/docs-shell'
import { PERMISSIONS } from '@/lib/constants'

/**
 * لایهٔ اختصاصی «پنل سایت» (ویراستار): از پنل مدیریت کاملاً جدا است؛
 * مشاهده تنها با مجوز مستقل «Site.Access».
 */
export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <RequirePermission permission={PERMISSIONS.siteAccess}>
      <DocsShell>{children}</DocsShell>
    </RequirePermission>
  )
}
