const tz = 'Asia/Kolkata'
export const money = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(paise / 100)
export const fmtDate = (d: string | Date) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: tz }).format(new Date(d))
export const fmtTime = (d: string | Date) => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(new Date(d))
export const fmtBoth = (d: string | Date) => `${fmtDate(d)}, ${fmtTime(d)}`
export const isoDay = (d: string | Date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(d))
export const hourLabel = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`

/** Postgres ranges look like ["2027-01-05 03:30:00+00","2027-01-05 12:30:00+00") */
export function parseRange(r: string) {
  const [a, b] = r.replace(/["[\]()]/g, '').split(',')
  const iso = (s: string) => new Date(s.replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'))
  return { start: iso(a), end: iso(b) }
}
export function whenText(r: string) {
  const { start, end } = parseRange(r)
  return isoDay(start) === isoDay(end) ? `${fmtDate(start)}, ${fmtTime(start)} to ${fmtTime(end)}` : `${fmtDate(start)} to ${fmtDate(end)}`
}
/** Hours since midnight in India on `day`, for placing a time on a day's grid. May be below 0 or above 24. */
export const hourOn = (day: string, d: Date) => (+d - +new Date(`${day}T00:00:00+05:30`)) / 36e5
export const words = (s: string) => { const t = s.replaceAll('_', ' '); return t[0].toUpperCase() + t.slice(1) }
export const exact = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(paise / 100)
export const payMethod = (m: string) => (m === 'upi' ? 'UPI' : m === 'tds' ? 'Tax deducted, TDS' : words(m))
/** The value a date and time field needs, in Indian time. */
export const localInput = (d?: string | null) => (d ? `${isoDay(d)}T${new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date(d))}` : '')
