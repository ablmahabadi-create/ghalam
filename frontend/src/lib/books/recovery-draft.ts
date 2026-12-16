export interface RecoveryDraft {
  base: string
  html: string
}

export interface StoredRecoveryDraft extends RecoveryDraft {
  key: string
  updatedAt: number
}

/** Plain, approximate preview without rendering or fetching embedded resources. */
export function recoveryTextPreview(html: string): string {
  return html
    .replace(/<\s*(?:br\s*\/?|\/(?:p|div|h[1-6]|li|blockquote))\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/g, (entity) => ({
      '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'",
    })[entity] ?? entity)
}

function draftKey(id: string, owner?: string) {
  const prefix = `qalam:book-draft:${id}`
  return owner ? `${prefix}:${owner}` : prefix
}

function parseDraft(raw: string | null): (RecoveryDraft & { updatedAt?: number }) | null {
  try {
    const value: unknown = JSON.parse(raw ?? 'null')
    if (!value || typeof value !== 'object') return null
    const draft = value as Record<string, unknown>
    if (typeof draft.base !== 'string' || typeof draft.html !== 'string') return null
    return { base: draft.base, html: draft.html, ...(typeof draft.updatedAt === 'number' ? { updatedAt: draft.updatedAt } : {}) }
  } catch {
    return null
  }
}

export function readRecoveryDraft(id: string, owner?: string): RecoveryDraft | null {
  try {
    const value = parseDraft(localStorage.getItem(draftKey(id, owner)))
    return value ? { base: value.base, html: value.html } : null
  } catch {
    return null
  }
}

/** List drafts without deleting or taking ownership of another tab's backup. */
export function listRecoveryDrafts(id: string): StoredRecoveryDraft[] {
  try {
    const prefix = draftKey(id)
    const results: StoredRecoveryDraft[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key || (key !== prefix && !key.startsWith(`${prefix}:`))) continue
      const draft = parseDraft(localStorage.getItem(key))
      if (draft) results.push({ key, base: draft.base, html: draft.html, updatedAt: draft.updatedAt ?? 0 })
    }
    return results.sort((a, b) => b.updatedAt - a.updatedAt || a.key.localeCompare(b.key))
  } catch {
    return []
  }
}

/** Delete only an explicitly selected snapshot. Another tab can still write
 * between the comparison and removal: users must close other editors first. */
export function deleteRecoveryDraft(id: string, snapshot: StoredRecoveryDraft): 'deleted' | 'changed' | 'error' {
  const prefix = draftKey(id)
  if (snapshot.key !== prefix && !snapshot.key.startsWith(`${prefix}:`)) return 'error'
  try {
    const current = parseDraft(localStorage.getItem(snapshot.key))
    if (!current || current.base !== snapshot.base || current.html !== snapshot.html || (current.updatedAt ?? 0) !== snapshot.updatedAt)
      return 'changed'
    localStorage.removeItem(snapshot.key)
    return 'deleted'
  } catch {
    return 'error'
  }
}

export function writeRecoveryDraft(id: string, draft: RecoveryDraft | null, owner?: string): boolean {
  try {
    const key = draftKey(id, owner)
    if (draft) localStorage.setItem(key, JSON.stringify({ ...draft, updatedAt: Date.now() }))
    else localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function acknowledgeRecoveryDraft(id: string, previous: string, saved: string, owner?: string) {
  const draft = readRecoveryDraft(id, owner)
  if (draft?.base !== previous) return
  writeRecoveryDraft(id, draft.html === saved ? null : { ...draft, base: saved }, owner)
}
