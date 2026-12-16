import { apiGet, apiPost } from './client'
import type { AuthUser, LoginCredentials } from '@/types/auth'

export function loginRequest(credentials: LoginCredentials): Promise<AuthUser> {
  return apiPost<AuthUser>('/api/auth/login', credentials)
}

export function fetchCurrentUser(): Promise<AuthUser> {
  return apiGet<AuthUser>('/api/auth/me')
}

export function logoutRequest(): Promise<unknown> {
  return apiPost('/api/auth/logout')
}

export function changePasswordRequest(currentPassword: string, newPassword: string): Promise<unknown> {
  return apiPost('/api/auth/change-password', { currentPassword, newPassword })
}
