import Link from 'next/link'
import { Suspense } from 'react'
import { Bar, btnQuiet, Card, Note, PageTitle, Views } from '@/components/app/kit'
import { LinkHint } from '@/components/app/link-hint'
import { RoomCalendar } from '@/components/app/room-calendar'
import { CalendarBones, Loading } from '@/components/app/skeleton'
import { Icon } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import type { CalBlock, CalEvent, CalRoom } from '@/lib/calendar'
import { getBookable } from '@/lib/catalog'
import { fmtBoth, hourOn, isoDay, money, parseRange } from '@/lib/format'
import { dayText, hoursText, isOpen, plusDays } from '@/lib/hours'
import { netPaid } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

type Item = { space_id: string; during: string; bookings: { id: string; ref: string; customer_name: string; status: string; amount_paise: number; covered_hours: number; checked_in_at: string | null; hold_expires_at: string | null; no_show_at: string | null; payments: { kind: string; amount_paise: number }[] } }
const range = (from: string, to: string) => `[${from}T00:00:00+05:30,${plusDays(to, 1)}T00:00:00+05:30)`

type View = 'day' | 'week' | 'month'
const link = (d: string, view: View) => `/staff/calendar/?${view === 'day' ? '' : `view=${view}&`}day=${d}`

export default async function Calendar({ searchParams }: PageProps<'/staff/calendar'>) {
  await requireStaff()
  const p = await searchParams, today = isoDay()
  const day = typeof p.day === 'string' && /^20\d\d-\d\d-\d\d$/.test(p.day) && !isNaN(+new Date(p.day)) ? new Date(p.day).toISOString().slice(0, 10) : today
  const view: View = p.view === 'week' || p.view === 'month' ? p.view : 'day', weekday = (new Date(day + 'T00:00:00Z').getUTCDay() + 6) % 7
  const from = view === 'week' ? plusDays(day, -weekday) : view === 'month' ? day.slice(0, 8) + '01' : day
  const to = view === 'week' ? plusDays(from, 6) : view === 'month' ? plusDays(plusDays(from, 31).slice(0, 8) + '01', -1) : day
  const step = view === 'day' ? 1 : 7, before = view === 'month' ? plusDays(from, -1).slice(0, 8) + '01' : plusDays(day, -step), after = view === 'month' ? plusDays(to, 1) : plusDays(day, step)
  const title = view === 'month' ? dayText(from, { month: 'long', year: 'numeric' }) : view === 'week' ? `${dayText(from, { day: 'numeric', month: 'long' })} to ${dayText(to, { day: 'numeric', month: 'long' })}` : dayText(day, { weekday: 'long', day: 'numeric', month: 'long' })
  const square = `${btnQuiet} relative w-11 px-0!`, unit = { day: 'day', week: 'week', month: 'month' }[view]
  // The heading is there at once. The key brings the grey shapes back when another day or view is chosen.
  return (
    <>
      <PageTitle here="Calendar" sub={view === 'day' ? 'Rooms booked by the hour. Desks are on the floor plan.' : 'Rooms booked by the hour. Choose a day to see its hours.'} action={<><Link href={link(before, view)} aria-label={`Previous ${unit}`} className={square}><Icon name="chevron-left" /><LinkHint /></Link><Link href={link(today, view)} className={`${btnQuiet} relative`}>Today<LinkHint /></Link><Link href={link(after, view)} aria-label={`Next ${unit}`} className={square}><Icon name="chevron-right" /><LinkHint /></Link><Views label="Show" current={view} items={[['day', 'Day', link(day, 'day')], ['week', 'Week', link(day, 'week')], ['month', 'Month', link(day, 'month')]]} /></>}>{title}</PageTitle>
      <Suspense key={view + from} fallback={<Loading><CalendarBones view={view} /></Loading>}><Plan {...{ day, view, from, to, today }} asked={typeof p.booking === 'string' ? p.booking : undefined} /></Suspense>
    </>
  )
}

async function Plan({ day, view, from, to, today, asked }: { day: string; view: View; from: string; to: string; today: string; asked?: string }) {
  const now = new Date(), db = await userClient(), { hours } = await getBookable()
  const { data: types, error } = await db.from('space_types').select('slug, price_paise, min_units, sort, spaces(id, name, capacity, price_paise, active)').eq('unit', 'hour').order('sort')
  if (error) throw new Error(error.message)
  const every = types.flatMap(t => (t.spaces as { id: string; name: string; capacity: number; price_paise: number | null; active: boolean }[]).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map(s => ({ id: s.id, name: s.name, type: t.slug, capacity: s.capacity, price: s.price_paise ?? t.price_paise, min: t.min_units, active: s.active })))
  const ids = every.map(r => r.id)
  // The database returns at most 1000 rows at a time, and a full month can have more.
  const load = async () => {
    const rows: Item[] = []
    for (let n = 0; ; n += 1000) {
      const r = await db.from('booking_items').select('space_id, during, bookings!inner(id, ref, customer_name, status, amount_paise, covered_hours, checked_in_at, hold_expires_at, no_show_at, payments(kind, amount_paise))').eq('active', true).in('space_id', ids).overlaps('during', range(from, to)).order('during').order('id').range(n, n + 999)
      if (r.error) throw new Error(r.error.message)
      rows.push(...(r.data as unknown as Item[]))
      if (r.data.length < 1000) return rows
    }
  }
  const [all, off, closures] = await Promise.all([load(), db.from('space_blocks').select('id, space_id, during, reason').in('space_id', ids).overlaps('during', range(from, to)).order('during'), db.from('closures').select('day, reason').gte('day', from).lte('day', to)])
  const failed = off.error ?? closures.error
  if (failed) throw new Error(failed.message)
  const items = all.filter(i => i.bookings.status !== 'held' || new Date(i.bookings.hold_expires_at!) > now).map(i => { const { start, end } = parseRange(i.during), d = isoDay(start); return { ...i, start, end, day: d, from: Math.floor(hourOn(d, start)), to: Math.ceil(hourOn(d, end)) } })
  const rooms: (CalRoom & { active: boolean })[] = every.filter(r => r.active || items.some(i => i.space_id === r.id)), roomIds = new Set(rooms.map(r => r.id))

  const why = (d: string) => (isOpen(d, hours) && !closures.data!.some(c => c.day === d) ? null : closures.data!.find(c => c.day === d)?.reason ?? 'Closed')
  if (!rooms.length) return <><Note icon="info" tone="grey">There are no rooms booked by the hour yet. Admin adds them in Spaces & prices.</Note></>

  if (view === 'day') {
    const events: CalEvent[] = items.map(i => {
      const b = i.bookings, due = b.status === 'confirmed' ? Math.max(0, b.amount_paise - netPaid(b.payments)) : 0, late = !b.checked_in_at && !b.no_show_at && b.status === 'confirmed' && i.end > now ? Math.floor((+now - +i.start) / 60000) : 0
      const [kind, text] = (b.status === 'held' ? ['held', 'Paying now'] : b.no_show_at ? ['held', 'No-show'] : due ? ['due', `${money(due)} to collect`] : b.checked_in_at ? ['in', 'Checked in'] : late > 10 ? ['due', late < 90 ? `${late} min late` : 'Not here yet'] : b.covered_hours ? ['member', 'Member hours'] : ['paid', 'Paid']) as [CalEvent['kind'], string]
      return { id: b.id, ref: b.ref, name: b.customer_name, room: i.space_id, from: i.from, to: i.to, kind: b.checked_in_at && due ? 'in' : kind, text, movable: b.status === 'confirmed' && !b.no_show_at && day >= today && (i.end > now || day === today), ready: b.status === 'confirmed' && !b.checked_in_at && !b.no_show_at && day === today && i.end > now }
    })
    const blocks: CalBlock[] = off.data!.filter(b => roomIds.has(b.space_id)).map(b => { const { start, end } = parseRange(b.during); return { id: b.id, room: b.space_id, from: hourOn(day, start), to: hourOn(day, end), reason: b.reason, when: `${fmtBoth(start)} to ${fmtBoth(end)}` } })
    const closed = why(day)
    return <>{closed && <Note className="mb-4" icon="calendar-x" tone={events.length ? 'amber' : 'grey'}><strong>Closed{closed !== 'Closed' && `: ${closed}`}.</strong> {events.length ? `${events.length === 1 ? '1 booking is' : `${events.length} bookings are`} on this day. Choose ${events.length === 1 ? 'it' : 'each one'} to move it.` : 'Nothing can be booked on this day.'}</Note>}
      <RoomCalendar key={day} day={day} rooms={rooms} events={events} blocks={blocks} open={Math.min(hours.open, ...events.map(e => e.from))} close={Math.max(hours.close, ...events.map(e => e.to))} hours={hours} now={day === today ? hourOn(day, now) : null} past={day < today} closed={!!closed} gst={hours.gst} asked={asked} /></>
  }

  const days = Array.from({ length: Math.round((+new Date(to) - +new Date(from)) / 864e5) + 1 }, (_, i) => plusDays(from, i))
  if (view === 'week') return (
    <>
      <Card flush><div tabIndex={0} role="group" aria-label="Week, scrolls sideways" className="relative overflow-x-auto focus-visible:-outline-offset-3"><table className="w-full min-w-[58rem] table-fixed text-left text-sm">
        <thead><tr><th scope="col" className="sticky left-0 z-1 w-32 bg-white px-4 py-3 font-semibold text-body sm:w-40">Room</th>{days.map(d => <th key={d} scope="col" className={`border-l border-line p-1 font-semibold ${d === today ? 'text-brand-dark' : ''}`}><Link href={link(d, 'day')} className="block rounded-md px-2 py-2 hover:bg-mist">{dayText(d)}{d === today && <span className="sr-only">, today</span>}{why(d) && <span className="block font-normal text-body">{why(d)}</span>}</Link></th>)}</tr></thead>
        <tbody>{rooms.map(r => <tr key={r.id} className="border-t border-line align-top"><th scope="row" className="sticky left-0 z-1 bg-white px-4 py-3 font-semibold">{r.name}</th>{days.map(d => { const list = items.filter(i => i.space_id === r.id && i.day === d), out = off.data!.filter(b => b.space_id === r.id && hourOn(d, parseRange(b.during).start) < hours.close && hourOn(d, parseRange(b.during).end) > hours.open); return <td key={d} className={`border-l border-line p-1.5 ${why(d) ? 'bg-mist' : ''}`}>{(list.length > 0 || out.length > 0) && <ul className="space-y-1">{list.map(i => <li key={i.bookings.id}><Link href={`${link(d, 'day')}&booking=${i.bookings.id}`} className="block rounded-md bg-info-soft px-2 py-1 leading-snug text-info hover:underline"><span className="block font-semibold">{hoursText(i.from, i.to)}</span><span className="block truncate">{i.bookings.customer_name}</span></Link></li>)}{out.map(b => <li key={b.id} className="rounded-md bg-[#efeeea] px-2 py-1 leading-snug text-[#4b4946]"><span className="font-semibold">Out of use</span><span className="block truncate">{b.reason}</span></li>)}</ul>}</td> })}</tr>)}</tbody>
      </table></div></Card>
    </>
  )
  const can = rooms.filter(r => r.active).length * (hours.close - hours.open), lead = (new Date(from + 'T00:00:00Z').getUTCDay() + 6) % 7
  return (
    <>
      <Card flush><div aria-hidden="true" className="grid grid-cols-7 text-center text-sm font-semibold text-body">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <span key={d} className="py-2.5">{d}</span>)}</div>
        <ol className="grid grid-cols-7 border-t border-line">{days.map((d, n) => { const list = items.filter(i => i.day === d), used = list.reduce((s, i) => s + i.to - i.from, 0), closed = why(d); return (
          <li key={d} style={n ? undefined : { gridColumnStart: lead + 1 }} className="min-w-0 border-r border-b border-line"><Link href={link(d, 'day')} className={`flex h-full min-h-20 flex-col gap-1 p-1.5 text-sm focus-visible:-outline-offset-3 sm:min-h-28 sm:p-3 ${closed ? 'bg-mist' : 'hover:bg-mist'}`}>
            <span className={`w-fit font-semibold ${d === today ? 'rounded-md bg-brand px-1.5 text-white' : ''}`}><span className="sr-only">{dayText(d, { weekday: 'long' })} </span>{+d.slice(8)}<span className="sr-only">{d === today && ', today'}</span></span>
            {closed && <span className="truncate text-body max-sm:sr-only">{closed}</span>}
            {list.length > 0 && <span className="mt-auto"><span className="font-semibold">{list.length}</span><span className="max-sm:sr-only"> booking{list.length > 1 && 's'}, {used} h</span><span className="mt-1.5 block"><Bar used={used} of={can} label={`${Math.round((used / can) * 100)}% of the room hours booked`} /></span></span>}
          </Link></li>) })}</ol></Card>
      <p className="mt-3 text-sm text-body">The bar shows how many of the day’s room hours are booked.</p>
    </>
  )
}
