/** رویداد حسابرسی (هم‌راستا با AuditLogDto بک‌اند). */
export interface AuditLogEntry {
  id: string
  occurredAtUtc: string
  actorUserId: string | null
  actorUsername: string
  actorRole: string | null
  operation: string
  targetType: string
  targetId: string | null
  outcome: string
  reason: string | null
  correlationId: string | null
  metadataJson: string | null
}

/** نتیجهٔ صفحه‌بندی‌شده. */
export interface PagedAuditResult {
  items: AuditLogEntry[]
  totalCount: number
  page: number
  pageSize: number
}
