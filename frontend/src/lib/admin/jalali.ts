// Display-only helpers: storage remains UTC (ADM-043).

const TEHRAN = 'Asia/Tehran'

export function formatUtcToTehran(
  utcIso: string | Date,
  options: Intl.DateTimeFormatOptions = {},
): string {
  const date = typeof utcIso === 'string' ? new Date(utcIso) : utcIso
  if (Number.isNaN(date.getTime())) return ''
  const fmt = new Intl.DateTimeFormat('fa-IR', {
    calendar: 'persian',
    timeZone: TEHRAN,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  })
  return fmt.format(date)
}

export function utcDateOnlyTehran(utcIso: string | Date): string {
  return formatUtcToTehran(utcIso, { hour: undefined, minute: undefined })
}
