/** ناحیهٔ منو: پنل سایت یا پنل مدیریت (هم‌راستا با MenuArea بک‌اند و سریال‌ساز رشته‌ای). */
export type MenuArea = 'Site' | 'Admin'

/** آیتم منوی مجاز کاربر که از سرور دریافت می‌شود. */
export interface MenuNode {
  id: string
  title: string
  path: string
  icon: string | null
  sortOrder: number
  area: MenuArea
  children: MenuNode[]
}
