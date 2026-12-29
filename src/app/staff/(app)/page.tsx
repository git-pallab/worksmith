import Link from 'next/link'
import { BookingList, bookingFields, type BookingRow } from '@/components/app/booking-list'
import { FindForm } from '@/components/app/find-form'
import { btn, Card, PageTitle } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { getDesk } from '@/lib/desk'
import { fmtDate, isoDay, money, words } from '@/lib/format'
import { dayRange, getSummary, leadStatuses } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

export default async function Today() {
  await requireStaff()
  const [s, desk, { data, error }] = await Promise.all([getSummary(), getDesk(), (await userClient()).from('bookings').select(bookingFields).in('status', ['confirmed', 'completed']).overlaps('during', dayRange(isoDay())).order('during').limit(200)])
  if (error) throw new Error(error.message)
  const stats: [string, React.ReactNode, string][] = [
    ['Bookings today', s.bookings_today, '/staff/bookings/'], ['Bookings checked in', s.checked_in, '/staff/bookings/'], ['Visitors to come', desk.visitors_expected, '/staff/visitors/'], ['Members checked in', desk.members_in, '/staff/visitors/'], ['Tickets to answer', desk.open_tickets, '/staff/tickets/'], ['New leads', s.new_leads, '/staff/leads/'],
    ['Tours to confirm', s.tours_to_confirm, '/staff/tours/'], ['Cancellations to review', s.pending_cancellations, '/staff/cancellations/'],
    ['Invoices overdue', s.overdue_invoices, '/staff/invoices/?show=overdue'], ['Memberships ending soon', s.memberships_ending, '/staff/memberships/?show=ending'],
    ...(s.month_revenue_paise === null ? [] : [['Received this month', money(s.month_revenue_paise), '/staff/invoices/?show=paid'] as [string, string, string]]),
  ]
  return (
    <>
      <PageTitle action={<Link href="/staff/bookings/new/" className={btn}>New booking</Link>}>Today, {fmtDate(new Date())}</PageTitle>
      <FindForm />
      <ul className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">{stats.map(([l, v, href]) => <li key={l}><Link href={href} className="block h-full border border-black/10 bg-white p-4 hover:border-brand"><span className="block text-2xl font-bold tabular-nums">{v}</span><span className="text-sm text-body">{l}</span></Link></li>)}</ul>
      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <section><h2 className="mb-3 text-lg">Who is coming</h2><BookingList rows={data as unknown as BookingRow[]} empty="No bookings for today yet." /></section>
        <div className="space-y-6">
          <Card title="Booked today">{s.occupancy.map(o => <div key={o.name} className="mb-4 last:mb-0"><p className="mb-1.5 flex justify-between text-sm"><span className="font-medium">{o.name}</span><span className="text-body">{o.booked} of {o.total}</span></p><div className="h-2 bg-black/10"><div className="h-full bg-brand" style={{ width: `${o.total ? (o.booked / o.total) * 100 : 0}%` }} /></div></div>)}</Card>
          {s.leads_by_status && <Card title="Lead pipeline"><dl className="divide-y divide-black/10">{leadStatuses.map(k => <div key={k} className="flex justify-between py-2"><dt><Link href={`/staff/leads/?status=${k}`} className="hover:text-brand">{words(k)}</Link></dt><dd className="font-semibold">{s.leads_by_status![k] ?? 0}</dd></div>)}</dl></Card>}
        </div>
      </div>
    </>
  )
}
