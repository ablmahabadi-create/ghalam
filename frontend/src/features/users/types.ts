/** کاربر مدیریتی (هم‌راستا با UserDto بک‌اند). */
export interface AdminUser {
  id: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  roles: string[]
  permissions: string[]
}

/** نقش سامانه (هم‌راستا با RoleDto بک‌اند). */
export interface AdminRole {
  id: string
  name: string
  description: string | null
  isSystemRole: boolean
  permissions: string[]
  menuIds: string[]
}

/** خلاصهٔ کتاب (هم‌راستا با BookSummaryDto بک‌اند). */
export interface AdminBookSummary {
  id: string
  title: string
  status: string
  totalChunks: number
  processedChunks: number
  errorMessage: string | null
  createdAtUtc: string
}

/** آیتم منو (هم‌راستا با MenuItemDto بک‌اند). */
export interface AdminMenuItem {
  id: string
  title: string
  path: string
  icon: string | null
  sortOrder: number
  parentId: string | null
  requiredPermission: string | null
  area: 'Site' | 'Admin'
  isActive: boolean
  roleIds: string[]
  children: AdminMenuItem[]
}

/** مجوز سامانه (هم‌راستا با PermissionDto بک‌اند). */
export interface AdminPermission {
  id: string
  key: string
  group: string
  description: string | null
}

/** حروف اول نام برای آواتار. */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '؟'
  if (parts.length === 1) return parts[0]!.slice(0, 2)
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`
}
