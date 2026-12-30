import Link from 'next/link'
import { BookingList, bookingFields, type BookingRow } from '@/components/app/booking-list'
import { btn, btnDark, btnQuiet, Field, input, PageTitle } from '@/components/app/kit'
import { Icon } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { dayRange } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '')

export default async function Bookings({ searchParams }: PageProps<'/staff/bookings'>) {
  await requireStaff()
  const p = await searchParams, date = /^\d{4}-\d\d-\d\d$/.test(one(p.date)) ? one(p.date) : '', status = one(p.status), q = one(p.q).replace(/[^\p{L}\p{N}@.+\- ]/gu, '').trim()
  let query = (await userClient()).from('bookings').select(bookingFields).order('created_at', { ascending: false }).limit(100)
  if (date) query = query.overlaps('during', dayRange(date))
  query = ['held', 'confirmed', 'completed', 'cancelled', 'expired'].includes(status) ? query.eq('status', status) : query.neq('status', 'expired')
  if (q) query = query.or(['ref', 'customer_name', 'customer_email', 'customer_phone'].map(c => `${c}.ilike."%${q}%"`).join(','))
  const { data, error } = await query
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle action={<Link href="/staff/bookings/new/" className={btn}><Icon name="plus" className="size-4.5" />New booking</Link>}>Bookings</PageTitle>
      <form className="mb-5 grid items-end gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]"><Field label="Name, phone, email or booking number"><input name="q" defaultValue={q} className={input} /></Field><Field label="Date"><input name="date" type="date" defaultValue={date} className={input} /></Field><Field label="Status"><select name="status" defaultValue={status} className={input}><option value="">All</option><option value="confirmed">Confirmed</option><option value="held">Awaiting payment</option><option value="cancelled">Cancelled</option><option value="expired">Expired</option></select></Field><div className="flex gap-2"><button className={`${btnDark} flex-1`}>Search</button><Link href="/staff/bookings/" className={btnQuiet}>Clear</Link></div></form>
      <BookingList rows={data as unknown as BookingRow[]} empty="No bookings match." />
      {data.length === 100 && <p className="mt-4 text-sm text-body">Showing the latest 100. Use the search to narrow the list.</p>}
    </>
  )
}
