import { apiGet, apiPut, apiDelete } from '@/lib/api/client'

export interface AdminPreferences {
  [key: string]: unknown
}

export async function loadAdminPreferences(): Promise<AdminPreferences> {
  try {
    const json = await apiGet<string>('/api/admin/preferences')
    if (!json) return {}
    return JSON.parse(json) as AdminPreferences
  } catch {
    return {}
  }
}

export async function saveAdminPreferences(prefs: AdminPreferences): Promise<void> {
  await apiPut('/api/admin/preferences', { preferencesJson: JSON.stringify(prefs) })
}

export async function resetAdminPreferences(): Promise<void> {
  await apiDelete('/api/admin/preferences')
}
