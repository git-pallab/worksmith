import Image from 'next/image'
import Link from 'next/link'
import { AccountTitle, Badge, btn, Empty, H2, List } from '@/components/app/kit'
import { Icon } from '@/components/icon'
import { requireMe } from '@/lib/auth'
import { money, parseRange, whenText } from '@/lib/format'
import { spaceImage } from '@/lib/spaces'
import { userClient } from '@/lib/supabase/server'

export default async function Bookings() {
  const me = await requireMe('/account/bookings/')
  const { data, error } = await (await userClient()).from('bookings').select('id, ref, during, status, hold_expires_at, amount_paise, space_type, space_types(name)').eq('user_id', me.id).neq('status', 'expired').order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error(error.message)
  const now = new Date()
  const all = data.filter(b => b.status !== 'held' || new Date(b.hold_expires_at) > now) as unknown as (typeof data[number] & { space_types: { name: string } })[]
  const upcoming = all.filter(b => ['held', 'confirmed'].includes(b.status) && parseRange(b.during).end > now).sort((a, b) => +parseRange(a.during).start - +parseRange(b.during).start)
  const past = all.filter(b => !upcoming.includes(b))
  const list = (rows: typeof all) => <List>{rows.map(b => <li key={b.id}><Link href={b.status === 'held' ? `/checkout/${b.id}/` : `/account/bookings/${b.id}/`} className="flex items-center gap-3.5 p-3.5 hover:bg-mist focus-visible:-outline-offset-3 sm:p-4"><Image src={spaceImage(b.space_type)} alt="" width={112} height={84} className="hidden h-15 w-20 rounded-lg object-cover sm:block" /><span className="min-w-0 flex-1"><span className="block font-semibold">{b.space_types.name}</span><span className="block text-[0.95rem] text-body">{whenText(b.during)}</span><span className="text-sm text-body">{b.ref}</span></span><span className="shrink-0 text-right"><Badge value={b.status} /><span className="mt-1.5 block font-semibold">{money(b.amount_paise)}</span></span><Icon name="chevron-right" className="size-4.5 text-body max-sm:hidden" /></Link></li>)}</List>
  return (
    <>
      <AccountTitle back={['Home', '/account/']} action={<Link href="/booking-space/" className={btn}>Book<span className="max-sm:sr-only"> a space</span></Link>}>My bookings</AccountTitle>
      <H2 className="mt-1">Coming up</H2>{upcoming.length ? list(upcoming) : <Empty>No upcoming bookings.</Empty>}
      {past.length > 0 && <><H2>Past and cancelled</H2>{list(past)}</>}
    </>
  )
}
