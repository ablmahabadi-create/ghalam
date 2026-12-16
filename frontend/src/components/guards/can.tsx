'use client'

import type { ReactNode } from 'react'
import { useAuth } from '@/hooks/use-auth'

interface CanProps {
  permission?: string
  anyOf?: readonly string[]
  role?: string
  anyRole?: readonly string[]
  fallback?: ReactNode
  children: ReactNode
}

/**
 * نمایش شرطی محتوا بر اساس مجوز یا نقش کاربر.
 * مثال: <Can anyOf={['Users.Manage']}>…</Can>
 */
export function Can({
  permission,
  anyOf,
  role,
  anyRole,
  fallback = null,
  children,
}: CanProps) {
  const { hasPermission, hasAnyPermission, hasRole, hasAnyRole } = useAuth()

  let allowed = true
  if (permission) allowed = allowed && hasPermission(permission)
  if (anyOf && anyOf.length > 0) allowed = allowed && hasAnyPermission(anyOf)
  if (role) allowed = allowed && hasRole(role)
  if (anyRole && anyRole.length > 0) allowed = allowed && hasAnyRole(anyRole)

  return <>{allowed ? children : fallback}</>
}
