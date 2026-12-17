import type { LucideIcon } from 'lucide-react'
import {
  CircleUser,
  FileText,
  KeyRound,
  LayoutDashboard,
  ShieldUser,
  Users,
} from 'lucide-react'

/** آیتم منوی ناوبری به سبک مترونیک. */
export interface MenuItem {
  title?: string
  icon?: LucideIcon
  path?: string
  heading?: string
  children?: MenuConfig
  disabled?: boolean
  badge?: string
  requiredPermission?: string
}

export type MenuConfig = MenuItem[]

/**
 * منوی سایدبار «پنل مدیریت» — این پنل از پنل سایت (ویراستار) کاملاً جدا است و
 * آیتم‌های آن بر اساس مجوزهای دریافتی از بک‌اند فیلتر می‌شوند.
 * منوهای پنل سایت در components/library/library-shell.tsx نگهداری می‌شوند و هرگز
 * با منوهای مدیریت ترکیب نمی‌شوند.
 */
export const ADMIN_SIDEBAR: MenuConfig = [
  {
    title: 'داشبورد',
    icon: LayoutDashboard,
    path: '/admin',
    requiredPermission: 'Admin.Access',
  },
  {
    title: 'مدیریت سامانه',
    icon: ShieldUser,
    children: [
      { title: 'کاربران', icon: Users, path: '/admin/users', requiredPermission: 'Users.Manage' },
      { title: 'نقش‌ها', icon: ShieldUser, path: '/admin/roles', requiredPermission: 'Roles.Manage' },
      {
        title: 'مجوزها',
        icon: KeyRound,
        path: '/admin/permissions',
        requiredPermission: 'Roles.Manage',
      },
      {
        title: 'لاگ‌های حسابرسی',
        icon: FileText,
        path: '/admin/audit',
        requiredPermission: 'Audit.View',
      },
    ],
  },
  {
    title: 'حساب کاربری',
    icon: CircleUser,
    path: '/admin/account',
  },
]
