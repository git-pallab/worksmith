import { z } from 'zod'
import { spaces } from './spaces'

export const todayInIndia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())

const optional = (max: number) => z.string().trim().max(max, 'This is too long.').transform(v => v || undefined).optional()
const name = z.string().trim().min(1, 'Enter your name.').max(120, 'This is too long.')
const email = z.string().trim().max(254).pipe(z.email('Enter a valid email address.'))
const date = (msg: string) => z.iso.date(msg).refine(d => d >= todayInIndia(), 'Choose today or a later date.')

/** Accepts common ways of typing a number; bare 10-digit Indian mobiles get +91. */
export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '')
  if (!/^[+\d\s().-]+$/.test(raw.trim())) return null
  if (/^0?[6-9]\d{9}$/.test(digits) && !raw.trim().startsWith('+')) return '+91' + digits.slice(-10)
  return digits.length >= 10 && digits.length <= 15 ? '+' + digits.replace(/^00/, '') : null
}
const phone = z.string().trim().min(1, 'Enter your phone number.').transform((v, ctx) => {
  const p = normalizePhone(v)
  if (!p) { ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number.' }); return z.NEVER }
  return p
})
const space_type = z.enum(spaces.map(s => s.slug), 'Choose a space.')
const team_size = z.coerce.number('Enter the number of people.').int('Enter a whole number.').min(1, 'Enter at least 1.').max(500, 'For more than 500 people, please call us.')
const whatsapp_ok = z.literal('on').optional().transform(v => v === 'on')
export const terms = ['1 month', '3 months', '6 months', '12 months or more', 'Not sure yet'] as const
const common = { name, email, source_page: optional(200), message: optional(4000) }

export const leadSchema = z.discriminatedUnion('kind', [
  z.object({ ...common, kind: z.literal('contact'), phone: phone.or(z.literal('').transform(() => undefined)), subject: optional(160), message: z.string().trim().min(1, 'Write a short message.').max(4000, 'This is too long.') }),
  z.object({ ...common, kind: z.literal('quote'), phone, company: optional(160), space_type, team_size, start_date: date('Choose a start date.').or(z.literal('').transform(() => undefined)), term: z.enum(terms).or(z.literal('').transform(() => undefined)).optional(), whatsapp_ok }),
  z.object({ ...common, kind: z.literal('tour'), phone, tour_date: date('Choose a date.'), tour_window: z.enum(['morning', 'afternoon', 'evening'], 'Choose a time.'), whatsapp_ok }),
])

export type LeadKind = z.infer<typeof leadSchema>['kind']
export type LeadState = { status: 'idle' | 'ok' | 'error'; message?: string; fields?: Record<string, string> }
