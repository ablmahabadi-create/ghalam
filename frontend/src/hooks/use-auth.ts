'use client'

import { useContext } from 'react'
import { AuthContext, type AuthContextValue } from '@/providers/auth-provider'

/** دسترسی به وضعیت احراز هویت و ابزارهای مجوز. */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth باید درون AuthProvider استفاده شود.')
  }
  return context
}
