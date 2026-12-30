import Link from 'next/link'
import { FloorPlan, type Seat } from '@/components/app/floor-plan'
import { btnDark, btnQuiet, Field, input, PageTitle } from '@/components/app/kit'
import { PrintButton } from '@/components/app/print-button'
import { requireStaff } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'
import { fmtBoth, fmtTime, isoDay, parseRange } from '@/lib/format'
import { dayText, hh, isOpen, plusDays, shortHour } from '@/lib/hours'
import { userClient } from '@/lib/supabase/server'

type Item = { space_id: string; during: string; bookings: { id: string; customer_name: string; status: string; checked_in_at: string | null; no_show_at: string | null; hold_expires_at: string | null } }
type Assigned = { space_id: string; memberships: { id: string; ref: string; end_date: string; companies: { name: string } } }

export default async function Floor({ searchParams }: PageProps<'/staff/floor'>) {
  await requireStaff()
  const p = await searchParams, now = new Date(), today = isoDay()
  const asked = typeof p.day === 'string' && /^20\d\d-\d\d-\d\d$/.test(p.day) && !isNaN(+new Date(p.day)), day = asked ? new Date(p.day as string).toISOString().slice(0, 10) : today, hour = Math.min(23, Math.max(0, parseInt(String(p.hour ?? '')) || 0))
  const at = asked ? new Date(`${day}T${hh(hour)}:00+05:30`) : now, whole = `[${day}T00:00:00+05:30,${plusDays(day, 1)}T00:00:00+05:30)`, db = await userClient()
  const [{ hours }, types, spaces, items, blocks, assigned] = await Promise.all([
    getBookable(), db.from('space_types').select('slug, name, price_paise').is('pool', null).order('sort'),
    db.from('spaces').select('id, name, space_type, price_paise').eq('active', true).limit(1000),
    db.from('booking_items').select('space_id, during, bookings!inner(id, customer_name, status, checked_in_at, no_show_at, hold_expires_at)').eq('active', true).overlaps('during', whole).order('during').limit(1000),
    db.from('space_blocks').select('id, space_id, during, reason').overlaps('during', whole).order('during'),
    db.from('membership_spaces').select('space_id, memberships!inner(id, ref, end_date, companies(name))').eq('active', true).eq('memberships.status', 'active').contains('during', `[${day},${day}]`).limit(1000),
  ])
  const error = types.error ?? spaces.error ?? items.error ?? blocks.error ?? assigned.error
  if (error) throw new Error(error.message)
  const list = (items.data as unknown as Item[]).filter(i => i.bookings.status !== 'held' || new Date(i.bookings.hold_expires_at!) > now).map(i => ({ ...i, ...parseRange(i.during) }))
  const off = blocks.data!.map(b => ({ ...b, ...parseRange(b.during) })), members = assigned.data as unknown as Assigned[]
  const on = (x: { start: Date; end: Date }) => x.start <= at && x.end > at, till = (d: Date) => (isoDay(d) === day ? fmtTime(d) : dayText(isoDay(d)))
  const withGst = (n: number) => (hours.gst.included ? n : Math.round((n * (100 + hours.gst.percent)) / 100)), open = isOpen(day, hours) && +new Date(`${day}T${hh(hours.close)}:00+05:30`) > +now
  const seats: Seat[] = spaces.data!.map(s => {
    const mine = list.filter(i => i.space_id === s.id), b = off.filter(x => x.space_id === s.id), cur = mine.find(on), block = b.find(on), m = members.find(x => x.space_id === s.id)?.memberships
    const next = [...mine.filter(i => i.start > at).map(i => ({ start: i.start, text: i.bookings.customer_name })), ...b.filter(x => x.start > at).map(x => ({ start: x.start, text: x.reason }))].sort((x, y) => +x.start - +y.start)[0]
    const base = { id: s.id, name: s.name, type: s.space_type, price: withGst(s.price_paise ?? types.data!.find(t => t.slug === s.space_type)?.price_paise ?? 0), bookable: false }
    if (block) return { ...base, state: 'off', line: `Out of use until ${till(block.end)}: ${block.reason}`, block: { id: block.id, reason: block.reason, clash: cur && { id: cur.bookings.id, name: cur.bookings.customer_name } } }
    if (cur) { const k = cur.bookings; return { ...base, state: 'used', who: k.customer_name, line: `Until ${till(cur.end)}`, detail: k.checked_in_at ? `Checked in ${isoDay(k.checked_in_at) === today ? 'at ' + fmtTime(k.checked_in_at) : fmtBoth(k.checked_in_at)}` : k.status === 'held' ? 'Paying now' : k.no_show_at ? 'Did not come' : 'Not checked in yet', booking: k.id, ready: k.status === 'confirmed' && !k.checked_in_at } }
    if (m) return { ...base, state: 'used', who: m.companies.name, line: `Membership ${m.ref}, until ${dayText(m.end_date, { day: 'numeric', month: 'short', year: 'numeric' })}`, membership: m.id }
    // A desk is sold for the whole day, so one that is promised for later today cannot be booked.
    return { ...base, state: next ? 'soon' : 'free', line: next ? `Free until ${fmtTime(next.start)}, then ${next.text}` : 'Free', bookable: s.space_type === 'flexible-desks' && !next && open }
  }).sort((a, b) => types.data!.findIndex(t => t.slug === a.type) - types.data!.findIndex(t => t.slug === b.type) || a.name.localeCompare(b.name, 'en', { numeric: true })) as Seat[]
  return (
    <>
      <PageTitle sub={asked ? `${dayText(day, { weekday: 'long', day: 'numeric', month: 'long' })} at ${shortHour(hour)}.` : `Now, ${fmtTime(now)}. Updates by itself.`} action={<PrintButton />}>Floor plan</PageTitle>
      <form className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-line bg-white p-4 print:hidden"><Field label="Day" className="min-w-36 flex-1 sm:flex-none"><input type="date" name="day" defaultValue={day} className={input} /></Field><Field label="Time" className="min-w-28 flex-1 sm:flex-none"><select name="hour" defaultValue={asked ? hour : Math.min(hours.close - 1, Math.max(hours.open, +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Asia/Kolkata' }).format(now)))} className={input}>{Array.from({ length: hours.close - hours.open }, (_, i) => hours.open + i).map(h => <option key={h} value={h}>{shortHour(h)}</option>)}</select></Field><button className={btnDark}>Show this time</button>{asked && <Link href="/staff/floor/" className={btnQuiet}>Back to now</Link>}</form>
      <FloorPlan key={day + hour} seats={seats} types={types.data!} day={day} live={!asked} editable={day >= today} from={`${day}T${hh(asked ? hour : hours.open)}`} to={`${day}T${hh(hours.close)}`} />
    </>
  )
}
