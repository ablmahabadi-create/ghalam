import type { ReactNode } from 'react'
import { RequirePermission } from '@/components/guards/require-permission'
import { PERMISSIONS } from '@/lib/constants'

/** ویرایشگر سند بخشی از پنل سایت است و مجوز مستقل «Site.Access» می‌خواهد. */
export default function EditorLayout({ children }: { children: ReactNode }) {
  return (
    <RequirePermission permission={PERMISSIONS.siteAccess}>
      {children}
    </RequirePermission>
  )
}
