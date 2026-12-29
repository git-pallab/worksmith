import Link from 'next/link'
import { notFound } from 'next/navigation'
import { BookingList, bookingFields, type BookingRow } from '@/components/app/booking-list'
import { Badge, Card, PageTitle, Rows } from '@/components/app/kit'
import { MemberCheckIn } from '@/components/app/member-check-in'
import { requireStaff } from '@/lib/auth'
import { fmtDate, isoDay, money } from '@/lib/format'
import { dayRange } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

type Person = { id: string; name: string | null; email: string; phone: string | null; company_id: string | null; company: string | null; member: boolean; membership_id: string | null; membership_ref: string | null; ends: string | null; checked_in_at: string | null }

export default async function Pass({ params }: PageProps<'/staff/pass/[id]'>) {
  await requireStaff()
  const { id } = await params, db = await userClient()
  const { data, error } = await db.rpc('pass_details', { p_user: id })
  if (error) { if (error.message.includes('not_found') || error.code === '22P02') notFound(); throw new Error(error.message) }
  const p = data as Person
  const [bookings, dues] = await Promise.all([
    db.from('bookings').select(bookingFields).eq('user_id', id).in('status', ['confirmed', 'completed']).overlaps('during', dayRange(isoDay())).order('during'),
    p.company_id ? db.from('invoice_list').select('id, number, balance_paise').eq('company_id', p.company_id).eq('state', 'overdue') : { data: [], error: null },
  ])
  const failed = bookings.error ?? dues.error
  if (failed) throw new Error(failed.message)
  return (
    <>
      <PageTitle action={p.member ? <Badge value="active_member" /> : <Badge value="no_membership" />}>{p.name ?? p.email}</PageTitle>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title={p.member ? 'Member' : 'Customer'}><Rows items={[['Email', p.email], ['Phone', p.phone && <a href={`tel:${p.phone}`} className="text-brand">{p.phone}</a>], ['Company', p.company], ['Membership', p.membership_id && <Link href={`/staff/memberships/${p.membership_id}/`} className="text-brand">{p.membership_ref}, until {fmtDate(p.ends!)}</Link>], ...dues.data!.map(i => ['Overdue', <Link key={i.id} href={`/staff/invoices/${i.id}/`} className="text-brand">{i.number}, {money(i.balance_paise)}</Link>] as [string, React.ReactNode])]} />
          {p.member && <div className="mt-4"><MemberCheckIn company={p.company_id!} email={p.email.toLowerCase()} at={p.checked_in_at} /></div>}</Card>
        <section><h2 className="mb-3 text-lg">Bookings today</h2><BookingList rows={bookings.data as unknown as BookingRow[]} empty={p.member ? 'No separate booking today.' : 'Nothing booked for today.'} /></section>
      </div>
    </>
  )
}
