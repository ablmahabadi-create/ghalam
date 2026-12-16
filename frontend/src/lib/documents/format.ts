/** قالب‌بندی زمان نسبی به فارسی. */
export function timeAgo(value: string): string {
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return ''

  const diffMinutes = Math.floor((Date.now() - timestamp) / 60000)
  const fa = (count: number): string => new Intl.NumberFormat('fa-IR').format(count)

  if (diffMinutes < 1) return 'همین حالا'
  if (diffMinutes < 60) return `${fa(diffMinutes)} دقیقه پیش`

  const hours = Math.floor(diffMinutes / 60)
  if (hours < 24) return `${fa(hours)} ساعت پیش`

  const days = Math.floor(hours / 24)
  if (days < 30) return `${fa(days)} روز پیش`

  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(timestamp))
}

/** تاریخ و ساعت کامل فارسی. */
export function formatDateTime(value: string): string {
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return '—'

  return new Intl.DateTimeFormat('fa-IR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp))
}

/** عدد فارسی. */
export function faNumber(value: number): string {
  return new Intl.NumberFormat('fa-IR').format(value)
}
