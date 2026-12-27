import type { ISODateString } from './types'

export function toISODate(timestamp: number): ISODateString {
  const d = new Date(timestamp)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}` as ISODateString
}

export function daysAgoTimestamp(daysAgo: number, hour = 17, minute = 30): number {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(hour, minute, 0, 0)
  return d.getTime()
}

export function formatRelativeDate(dateStr: ISODateString): string {
  const today = toISODate(Date.now())
  const yesterday = toISODate(daysAgoTimestamp(1))
  if (dateStr === today) return 'Today'
  if (dateStr === yesterday) return 'Yesterday'

  const [y = 1970, m = 1, d = 1] = dateStr.split('-').map(Number)
  const dateObj = new Date(y, m - 1, d)
  const todayObj = new Date()
  todayObj.setHours(0, 0, 0, 0)
  const diffDays = Math.round((todayObj.getTime() - dateObj.getTime()) / (1000 * 60 * 60 * 24))

  if (diffDays > 1 && diffDays <= 7) {
    return `${diffDays} days ago`
  }

  return dateObj.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: dateObj.getFullYear() !== todayObj.getFullYear() ? 'numeric' : undefined,
  })
}

export function formatDurationClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(clamped / 3600)
  const mins = Math.floor((clamped % 3600) / 60)
  const secs = clamped % 60
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}
