import Link from 'next/link'
import { redirect } from 'next/navigation'
import { BookingList, bookingFields, type BookingRow } from '@/components/app/booking-list'
import { FindForm } from '@/components/app/find-form'
import { Empty, PageTitle } from '@/components/app/kit'
import { MemberCheckIn } from '@/components/app/member-check-in'
import { VisitorList } from '@/components/app/visitor-list'
import { requireStaff } from '@/lib/auth'
import { type Visitor, visitorFields } from '@/lib/desk'
import { isoDay } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

type Member = { email: string; name: string | null; company_id: string; companies: { name: string; memberships: { id: string; status: string; start_date: string; end_date: string }[] } }

/** One box for reception: a scanned code opens its page, anything else is searched for today's arrivals. */
export default async function Find({ searchParams }: PageProps<'/staff/find'>) {
  await requireStaff()
  const raw = (await searchParams).q, text = typeof raw === 'string' ? raw.trim().slice(0, 300) : ''
  const code = text.match(/\/staff\/(pass|bookings)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/i)
  if (code) redirect(`/staff/${code[1].toLowerCase()}/${code[2]}/`)
  const q = text.replace(/[^\p{L}\p{N}@.+\- ]/gu, '').trim(), db = await userClient(), today = isoDay()
  if (/^ws-?\d+$/i.test(q)) {
    const { data } = await db.from('bookings').select('id').eq('ref', q.toUpperCase().replace(/^WS-?/, 'WS-')).maybeSingle()
    if (data) redirect(`/staff/bookings/${data.id}/`)
  }
  if (!q) return <><PageTitle>Find someone</PageTitle><FindForm focus /><Empty>Scan a customer’s code, or type a name, phone, email or booking number.</Empty></>
  const like = (...columns: string[]) => columns.map(c => `${c}.ilike."%${q}%"`).join(',')
  const [bookings, members, visitors, inToday] = await Promise.all([
    db.from('bookings').select(bookingFields).eq('status', 'confirmed').overlaps('during', `[${today}T00:00:00+05:30,)`).or(like('ref', 'customer_name', 'customer_email', 'customer_phone')).order('during').limit(20),
    db.from('company_members').select('email, name, company_id, companies(name, memberships(id, status, start_date, end_date))').or(like('email', 'name')).limit(20),
    db.from('visitors').select(visitorFields).eq('expected_on', today).or(like('name', 'host_name', 'phone')).order('created_at').limit(20),
    db.from('check_ins').select('company_id, email, at').eq('day', today).limit(1000),
  ])
  const failed = bookings.error ?? members.error ?? visitors.error ?? inToday.error
  if (failed) throw new Error(failed.message)
  const team = (members.data as unknown as Member[]).flatMap(m => { const now = m.companies.memberships.find(x => x.status === 'active' && x.start_date <= today && x.end_date >= today); return now ? [{ ...m, membership: now.id }] : [] })
  return (
    <>
      <PageTitle>Find someone</PageTitle><FindForm key={q} q={q} focus />
      {!team.length && !bookings.data!.length && !visitors.data!.length && <Empty>Nobody matches “{q}”. <Link href={`/staff/bookings/?q=${encodeURIComponent(q)}`} className="font-semibold text-brand underline">Search all bookings</Link></Empty>}
      {team.length > 0 && <section className="mb-8"><h2 className="mb-3 text-lg">Members</h2><ul className="space-y-2">{team.map(m => <li key={m.email} className="flex flex-wrap items-center justify-between gap-3 border border-black/10 bg-white p-4"><Link href={`/staff/memberships/${m.membership}/`} className="hover:text-brand"><span className="block font-semibold">{m.name ?? m.email}</span><span className="text-sm text-body">{m.companies.name} · {m.email}</span></Link><MemberCheckIn company={m.company_id} email={m.email} at={inToday.data!.find(c => c.company_id === m.company_id && c.email === m.email)?.at ?? null} /></li>)}</ul></section>}
      {bookings.data!.length > 0 && <section className="mb-8"><h2 className="mb-3 text-lg">Bookings from today</h2><BookingList rows={bookings.data as unknown as BookingRow[]} empty="" /></section>}
      {visitors.data!.length > 0 && <section><h2 className="mb-3 text-lg">Visitors today</h2><VisitorList rows={visitors.data as Visitor[]} today empty="" /></section>}
    </>
  )
}
