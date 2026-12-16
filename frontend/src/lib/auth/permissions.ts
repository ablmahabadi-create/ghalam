import type { AuthUser } from '@/types/auth'

/** بررسی وجود یک کلید مجوز. */
export function hasPermission(user: AuthUser | null, permission: string): boolean {
  return user?.permissions.includes(permission) ?? false
}

/** بررسی وجود حداقل یکی از کلیدهای مجوز. */
export function hasAnyPermission(user: AuthUser | null, permissions: readonly string[]): boolean {
  if (!user || permissions.length === 0) return false
  return permissions.some((permission) => user.permissions.includes(permission))
}

/** بررسی وجود همه کلیدهای مجوز. */
export function hasAllPermissions(user: AuthUser | null, permissions: readonly string[]): boolean {
  if (!user) return false
  return permissions.every((permission) => user.permissions.includes(permission))
}

/** بررسی عضویت در یک نقش. */
export function hasRole(user: AuthUser | null, role: string): boolean {
  return user?.roles.includes(role) ?? false
}

/** بررسی عضویت در حداقل یکی از نقش‌ها. */
export function hasAnyRole(user: AuthUser | null, roles: readonly string[]): boolean {
  if (!user || roles.length === 0) return false
  return roles.some((role) => user.roles.includes(role))
}
