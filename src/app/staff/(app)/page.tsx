import Link from 'next/link'
import { BookingTable, bookingFields, stillDue, type BookingRow } from '@/components/app/booking-list'
import { Bar, btn, btnQuiet, Card, Chip, ListLink, PageTitle, Stats, textLink, Views } from '@/components/app/kit'
import { VisitorRows } from '@/components/app/visitor-list'
import { Icon, type IconName } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'
import { getDesk, type Visitor, visitorFields } from '@/lib/desk'
import { fmtTime, hourLabel, isoDay, money, parseRange } from '@/lib/format'
import { isOpen } from '@/lib/hours'
import { dayRange, getSummary } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`

export default async function Today({ searchParams }: PageProps<'/staff'>) {
  await requireStaff()
  const { show: asked } = await searchParams, show = asked === 'all' || asked === 'in' ? asked : 'next', db = await userClient(), today = isoDay(), now = new Date()
  const [s, desk, { hours }, bookings, visits, tours] = await Promise.all([
    getSummary(), getDesk(), getBookable(),
    db.from('bookings').select(bookingFields).in('status', ['confirmed', 'completed']).overlaps('during', dayRange(today)).order('during').limit(300),
    db.from('visitors').select(visitorFields).eq('expected_on', today).is('cancelled_at', null).is('left_at', null).order('arrived_at', { nullsFirst: false }).order('expected_at', { nullsFirst: false }).limit(6),
    db.from('tours').select('id, lead_id, scheduled_at, leads(name)').eq('status', 'confirmed').gte('scheduled_at', `${today}T00:00:00+05:30`).lte('scheduled_at', `${today}T23:59:59+05:30`).order('scheduled_at'),
  ])
  const failed = bookings.error ?? visits.error ?? tours.error
  if (failed) throw new Error(failed.message)
  const all = bookings.data as unknown as BookingRow[], next = all.filter(b => !b.checked_in_at && !b.no_show_at && parseRange(b.during).end > now), inside = all.filter(b => b.checked_in_at), rows = show === 'all' ? all : show === 'in' ? inside : next
  const owing = all.filter(b => stillDue(b) > 0), owed = owing.reduce((n, b) => n + stillDue(b), 0), desks = s.occupancy.find(o => o.name === 'Flexible Desks')
  const hour = +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Kolkata' }).format(now) % 24
  const open = isOpen(today, hours) ? `Open ${hourLabel(hours.open)} to ${hourLabel(hours.close)}.` : 'Closed today.'
  const waiting = ([
    [s.pending_cancellations, 'undo-2', plural(s.pending_cancellations, 'cancellation') + ' to decide', 'The customer is waiting for an answer', '/staff/cancellations/'],
    [desk.pending_changes, 'calendar-clock', plural(desk.pending_changes, 'booking change') + ' to decide', 'The customer would like another day or time', '/staff/cancellations/#changes'],
    [desk.open_tickets, 'life-buoy', plural(desk.open_tickets, 'support request') + ' to answer', 'The longest wait comes first', '/staff/tickets/'],
    [s.new_leads, 'users-round', plural(s.new_leads, 'new lead'), 'Nobody has contacted them yet', '/staff/leads/'],
    [s.tours_to_confirm, 'footprints', plural(s.tours_to_confirm, 'tour') + ' to confirm', 'Choose a time with the customer', '/staff/tours/'],
    [s.overdue_invoices, 'receipt-indian-rupee', plural(s.overdue_invoices, 'invoice') + ' overdue', 'Past the due date and not fully paid', '/staff/invoices/?show=overdue'],
    [s.memberships_ending, 'building-2', plural(s.memberships_ending, 'membership') + ' ending soon', 'Within the next 45 days', '/staff/memberships/?show=ending'],
  ] as [number, IconName, string, string, string][]).filter(([n]) => n > 0)
  return (
    <>
      <PageTitle here="Today" sub={<>{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' }).format(now)}. {open}</>} action={<><Link href="/staff/visitors/" className={btnQuiet}><Icon name="user-plus" className="size-4.5" />Log a visitor</Link><Link href="/staff/bookings/new/" className={btn}><Icon name="plus" className="size-4.5" />New booking</Link></>}>{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}</PageTitle>
      <Stats items={[
        ['Checked in today', desk.members_in + inside.length, `${plural(desk.members_in, 'member')}, ${plural(inside.length, 'booking')}`, '/staff/?show=in'],
        ['Visitors inside', desk.visitors_inside, `${desk.visitors_expected} still to come`, '/staff/visitors/'],
        ...(desks ? [['Desks free today', desk.desks_free, `of ${desks.total} flexible desks`, '/staff/floor/'] as [string, number, string, string]] : []),
        ['Still to collect', money(owed), owing.length ? `From ${plural(owing.length, 'booking')} today` : 'Everything today is paid', '/staff/?show=all'],
        ...(s.month_revenue_paise === null ? [] : [['Received this month', money(s.month_revenue_paise), 'All payments, less refunds', '/staff/invoices/?show=paid'] as [string, string, string, string]]),
      ]} />
      <div className="grid items-start gap-5 xl:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-5">
          <Card flush title="Who is coming" action={<Views label="Bookings to show" current={show} items={[['next', 'Next', '/staff/'], ['all', 'All day', '/staff/?show=all'], ['in', 'Checked in', '/staff/?show=in']]} />}><BookingTable today rows={rows} empty={all.length ? show === 'in' ? 'Nobody is checked in yet.' : 'Nobody else is expected today.' : 'No bookings for today yet.'} /></Card>
          <Card title="Booked today" action={<Link href="/staff/floor/" className={`${textLink} text-sm`}>Floor plan</Link>}><ul className="space-y-3">{s.occupancy.map(o => <li key={o.name} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 sm:grid-cols-[11rem_1fr_5rem]"><span>{o.name}</span><span className="font-semibold tabular-nums sm:order-last sm:text-right">{o.booked} of {o.total}</span><span className="max-sm:col-span-2"><Bar used={o.booked} of={o.total} label={`${o.booked} of ${o.total} ${o.name} booked`} /></span></li>)}</ul></Card>
        </div>
        <div className="min-w-0 space-y-5">
          <Card flush title="Needs you" action={waiting.length > 0 && <Chip tone="red">{waiting.reduce((n, [x]) => n + x, 0)}</Chip>}>{waiting.length ? <ul className="divide-y divide-line border-t border-line">{waiting.map(([, icon, title, text, href]) => <ListLink key={href} href={href} icon={icon} title={title} text={text} />)}</ul> : <p className="px-5 pb-6 text-body">Nothing is waiting. Well done.</p>}</Card>
          {tours.data!.length > 0 && <Card flush title="Tours today" action={<Link href="/staff/tours/" className={`${textLink} text-sm`}>All tours</Link>}><ul className="divide-y divide-line border-t border-line">{(tours.data as unknown as { id: string; lead_id: string; scheduled_at: string; leads: { name: string } }[]).map(t => <ListLink key={t.id} href={`/staff/leads/${t.lead_id}/`} icon="footprints" title={t.leads.name} text={fmtTime(t.scheduled_at)} />)}</ul></Card>}
          <Card flush title="Visitors" action={<Link href="/staff/visitors/" className={`${textLink} text-sm`}>All visitors</Link>}><VisitorRows rows={visits.data as Visitor[]} today short empty="No visitors expected or inside." /></Card>
        </div>
      </div>
    </>
  )
}
