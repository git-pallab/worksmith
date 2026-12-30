import Image from 'next/image'
import Link from 'next/link'
import { AccountTitle, Bar, btn, btnQuiet, Card, Chip, H2, List, ListLink, textLink } from '@/components/app/kit'
import { Icon, type IconName } from '@/components/icon'
import { requireMe } from '@/lib/auth'
import { getRoomHours } from '@/lib/billing'
import { getPrices } from '@/lib/catalog'
import { getAnnouncements } from '@/lib/desk'
import { fmtDate, isoDay, money, parseRange, whenText } from '@/lib/format'
import { spaceImage } from '@/lib/spaces'
import { userClient } from '@/lib/supabase/server'

type Next = { id: string; during: string; status: string; hold_expires_at: string; space_type: string; space_types: { name: string }; booking_items: { spaces: { name: string } | null }[] }
type Todo = { key: string; icon: IconName; title: string; text: string; href: string; button: string }

export default async function Home() {
  const me = await requireMe(), db = await userClient(), now = new Date(), today = isoDay()
  const [[news], prices, hours, bookings, invoices, quotes, contracts, tickets, visitors] = await Promise.all([
    getAnnouncements(1), getPrices(), getRoomHours(),
    db.from('bookings').select('id, during, status, hold_expires_at, space_type, space_types(name), booking_items(spaces(name))').eq('user_id', me.id).in('status', ['held', 'confirmed']).overlaps('during', `[${now.toISOString()},)`).order('during').limit(20),
    db.from('invoice_list').select('id, number, state, due_on, balance_paise').in('state', ['due', 'overdue']).order('due_on').limit(3),
    db.from('quotes').select('id, ref, valid_until').eq('status', 'sent').gte('valid_until', today).order('created_at', { ascending: false }).limit(3),
    db.from('memberships').select('id, description').eq('status', 'sent').limit(3),
    db.from('tickets').select('id, subject').eq('user_id', me.id).eq('status', 'answered').order('updated_at', { ascending: false }).limit(3),
    db.from('visitors').select('id, name, arrived_at').eq('host_id', me.id).eq('expected_on', today).not('arrived_at', 'is', null).is('left_at', null).order('arrived_at', { ascending: false }).limit(3),
  ])
  const failed = [bookings, invoices, quotes, contracts, tickets, visitors].find(r => r.error)?.error
  if (failed) throw new Error(failed.message)
  const coming = (bookings.data as unknown as Next[]).filter(b => b.status !== 'held' || new Date(b.hold_expires_at) > now), next = coming[0]
  const start = next && isoDay(parseRange(next.during).start), when = start && (start <= today ? 'Today' : start === isoDay(new Date(now.getTime() + 864e5)) ? 'Tomorrow' : fmtDate(start))
  const places = next?.booking_items.map(i => i.spaces?.name).filter(Boolean) ?? []
  const todo: Todo[] = [
    ...contracts.data!.map(m => ({ key: m.id, icon: 'file-text' as const, title: 'Contract to accept', text: m.description, href: '/account/membership/', button: 'Read' })),
    ...invoices.data!.map(i => ({ key: i.id, icon: 'receipt-indian-rupee' as const, title: i.state === 'overdue' ? `Invoice was due ${fmtDate(i.due_on)}` : `Invoice due ${fmtDate(i.due_on)}`, text: money(i.balance_paise), href: `/account/invoices/${i.id}/`, button: 'Pay' })),
    ...quotes.data!.map(q => ({ key: q.id, icon: 'file-text' as const, title: `Quote ${q.ref} to answer`, text: `Valid until ${fmtDate(q.valid_until)}`, href: '/account/quotes/', button: 'Open' })),
    ...tickets.data!.map(t => ({ key: t.id, icon: 'life-buoy' as const, title: 'Our team replied', text: t.subject, href: `/account/support/${t.id}/`, button: 'Read' })),
  ]
  const again: [string, string, IconName][] = [['flexible-desks', 'Desk', 'laptop'], ['meeting-rooms', 'Room', 'presentation'], ['podcast-studio', 'Studio', 'mic']]
  return (
    <>
      <AccountTitle here="My account">{me.name ? `Hello, ${me.name.split(' ')[0]}` : 'Hello'}</AccountTitle>
      <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {next ? (
            <Link href={next.status === 'held' ? `/checkout/${next.id}/` : `/account/bookings/${next.id}/`} className="group block overflow-hidden rounded-2xl border border-line bg-white hover:border-black/30">
              <span className="relative block h-36 sm:h-52"><Image src={spaceImage(next.space_type)} alt="" fill sizes="(max-width: 1024px) 100vw, 560px" className="object-cover" /></span>
              <span className="block px-4 py-3.5 sm:px-5 sm:py-4"><span className="flex items-start justify-between gap-3"><strong className="text-lg leading-snug font-semibold">{places.length > 2 ? `${places.length} desks` : places.join(', ') || next.space_types.name}</strong><Chip tone={next.status === 'held' ? 'amber' : 'blue'}>{next.status === 'held' ? 'Awaiting payment' : when}</Chip></span>
                <span className="mt-0.5 block text-body">{whenText(next.during)}</span>
                <span className="mt-2.5 flex items-center gap-2 font-semibold text-brand-dark group-hover:underline"><Icon name={next.status === 'held' ? 'credit-card' : 'qr-code'} />{next.status === 'held' ? 'Finish your payment' : 'Show entry code'}</span></span>
            </Link>
          ) : <Card><p className="text-lg font-semibold">Nothing booked yet</p><p className="mt-1 mb-4 text-body">Pick a desk or a room and pay online. It takes about a minute.</p><Link href="/booking-space/" className={btn}>Book a space</Link></Card>}
          {coming.length > 1 && <Link href="/account/bookings/" className={`${textLink} inline-block py-1`}>{coming.length - 1} more coming up</Link>}
          <section><H2 className="mt-1">{next ? 'Book again' : 'Quick booking'}</H2><ul className="grid grid-cols-3 gap-2.5">{again.map(([slug, label, icon]) => <li key={slug}><Link href={`/booking-space/?space=${slug}`} className="block h-full rounded-xl border border-line bg-white p-3.5 hover:border-black/30"><Icon name={icon} className="size-6 text-brand" /><strong className="mt-2 block font-semibold">{label}</strong>{prices?.of[slug] && <span className="block text-sm text-body">{money(prices.of[slug].paise)} {prices.of[slug].per === 'hour' ? 'an hour' : `a ${prices.of[slug].per}`}</span>}</Link></li>)}</ul></section>
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {visitors.data!.map(v => <p key={v.id} role="status" className="flex items-center gap-2.5 rounded-xl bg-good-soft px-4 py-3 text-good"><Icon name="user-round-check" /><span><strong>{v.name}</strong> has arrived and is at reception.</span></p>)}
          {todo.length > 0 && <Card title="For you" flush><ul className="divide-y divide-line border-t border-line">{todo.map(t => <li key={t.key} className="flex items-center gap-3 px-5 py-3"><Icon name={t.icon} className="size-5.5 text-body" /><span className="min-w-0 flex-1"><span className="block font-semibold">{t.title}</span><span className="block truncate text-sm text-body">{t.text}</span></span><Link href={t.href} className={t.button === 'Pay' ? btn : btnQuiet}>{t.button}<span className="sr-only">: {t.title}</span></Link></li>)}</ul></Card>}
          {hours.map(h => <Card key={h.membership_id} title={h.company} action={<Link href="/account/membership/" className={`${textLink} text-sm`}>Details</Link>}><p className="mb-2 flex justify-between gap-3"><span>Room hours until {fmtDate(h.month_end)}</span><strong>{h.included - h.used} of {h.included} left</strong></p><Bar left={h.included - h.used} of={h.included} label={`${h.included - h.used} of ${h.included} room hours left`} /></Card>)}
          {news && <Link href="/account/community/" className="flex items-start gap-3 rounded-xl border border-line bg-white p-4 hover:border-black/30 sm:p-5"><Icon name="megaphone" className="mt-0.5 size-5.5 text-brand" /><span className="min-w-0"><strong className="block font-semibold">{news.title}</strong><span className="line-clamp-2 text-[0.95rem] text-body">{news.body}</span></span></Link>}
          <List><ListLink href="/account/visitors/" icon="user-plus" title="Invite a visitor" /><ListLink href="/account/support/" icon="life-buoy" title="Get help" /></List>
        </div>
      </div>
    </>
  )
}
