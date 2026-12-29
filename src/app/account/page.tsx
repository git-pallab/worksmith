import Link from 'next/link'
import { Badge, btn, Empty, PageTitle } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'
import { getAnnouncements } from '@/lib/desk'
import { money, parseRange, whenText } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Bookings() {
  const me = await requireMe()
  const [[news], { data, error }] = await Promise.all([getAnnouncements(1), (await userClient()).from('bookings').select('id, ref, during, status, hold_expires_at, amount_paise, space_types(name)').eq('user_id', me.id).neq('status', 'expired').order('created_at', { ascending: false }).limit(100)])
  if (error) throw new Error(error.message)
  const now = new Date()
  const all = data.filter(b => b.status !== 'held' || new Date(b.hold_expires_at) > now) as unknown as (typeof data[number] & { space_types: { name: string } })[]
  const upcoming = all.filter(b => ['held', 'confirmed'].includes(b.status) && parseRange(b.during).end > now).sort((a, b) => +parseRange(a.during).start - +parseRange(b.during).start)
  const past = all.filter(b => !upcoming.includes(b))
  const list = (rows: typeof all) => <ul className="space-y-3">{rows.map(b => <li key={b.id}><Link href={b.status === 'held' ? `/checkout/${b.id}/` : `/account/bookings/${b.id}/`} className="flex items-center justify-between gap-4 border border-black/10 bg-white p-4 hover:border-brand"><span><span className="block font-semibold">{b.space_types.name}</span><span className="block text-sm text-body">{whenText(b.during)}</span><span className="text-sm text-body">{b.ref}</span></span><span className="text-right"><Badge value={b.status} /><span className="mt-2 block font-semibold">{money(b.amount_paise)}</span></span></Link></li>)}</ul>
  return (
    <>
      <PageTitle action={<Link href="/booking-space/" className={btn}>Book a space</Link>}>{me.name ? `Hello, ${me.name.split(' ')[0]}` : 'My bookings'}</PageTitle>
      {news && <Link href="/account/community/" className="mb-5 block border-l-4 border-brand bg-white p-4 hover:text-brand"><strong className="block">{news.title}</strong><span className="line-clamp-2 text-sm text-body">{news.body}</span></Link>}
      <nav aria-label="Quick links" className="mb-8 grid grid-cols-3 gap-2 sm:gap-3">{[['/account/pass/', 'My pass'], ['/account/visitors/', 'Invite a visitor'], ['/account/support/', 'Get help']].map(([href, t]) => <Link key={href} href={href} className="grid min-h-14 place-items-center border border-black/10 bg-white px-2 text-center text-sm font-semibold hover:border-brand hover:text-brand">{t}</Link>)}</nav>
      <h2 className="mb-3 text-lg">Upcoming</h2>{upcoming.length ? list(upcoming) : <Empty>No upcoming bookings.</Empty>}
      {past.length > 0 && <><h2 className="mt-8 mb-3 text-lg">Past and cancelled</h2>{list(past)}</>}
    </>
  )
}
