import type { Hours } from './catalog'
import { isoDay } from './format'

/** Works on plain dates (2027-01-05), so the visitor's own time zone never shifts a day. */
const utc = (d: string) => new Date(d + 'T00:00:00Z')
export const hh = (h: number) => `${String(h).padStart(2, '0')}:00`
export const isOpen = (d: string, h: Hours) => h.openDays.includes(utc(d).getUTCDay()) && !h.closures.includes(d)
export const plusDays = (d: string, n: number) => new Date(+utc(d) + n * 864e5).toISOString().slice(0, 10)
export const dayText = (d: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('en-IN', { ...o, timeZone: 'UTC' }).format(utc(d))
/** "10 AM to 12 PM" from whole hours. */
export const hoursText = (from: number, to: number) => `${shortHour(from)} to ${shortHour(to)}`
export const shortHour = (h: number) => `${h % 12 || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`

/** Today in India, or the next open day once today is nearly over. */
export function firstOpenDay(h: Hours) {
  let d = isoDay()
  const hourNow = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date()))
  if (hourNow >= h.close - 1) d = plusDays(d, 1)
  for (let i = 0; i < 60 && !isOpen(d, h); i++) d = plusDays(d, 1)
  return d
}
