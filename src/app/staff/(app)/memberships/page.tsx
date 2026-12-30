import Link from 'next/link'
import { Badge, btn, Card, Empty, PageTitle, Table, Tabs, Who } from '@/components/app/kit'
import { Icon } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { membershipFields, membershipState, spaceNames, type Membership } from '@/lib/billing'
import { fmtDate, isoDay, money } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

const tabs = { active: 'Active', ending: 'Ending soon', sent: 'Waiting for acceptance', ended: 'Ended' }

export default async function Memberships({ searchParams }: PageProps<'/staff/memberships'>) {
  const me = await requireStaff(), { show: raw } = await searchParams, show = typeof raw === 'string' && raw in tabs ? raw as keyof typeof tabs : 'active'
  const today = isoDay(), soon = isoDay(new Date(Date.now() + 45 * 864e5))
  let q = (await userClient()).from('memberships').select(membershipFields).order(show === 'sent' ? 'created_at' : 'end_date', { ascending: show !== 'ended' }).limit(500)
  if (show === 'sent') q = q.eq('status', 'sent')
  else if (show === 'ended') q = q.or(`status.eq.cancelled,and(status.eq.active,end_date.lt.${today})`)
  else { q = q.eq('status', 'active').gte('end_date', today); if (show === 'ending') q = q.lte('end_date', soon) }
  const { data, error } = await q
  if (error) throw new Error(error.message)
  const rows = data as unknown as Membership[]
  return (
    <>
      <PageTitle action={me.role === 'admin' && <Link href="/staff/memberships/new/" className={btn}><Icon name="plus" className="size-4.5" />New membership</Link>}>Memberships</PageTitle>
      <Tabs current={show} items={Object.entries(tabs).map(([key, label]) => ({ key, label, href: `/staff/memberships/?show=${key}` }))} />
      {rows.length ? <Card flush><Table label="Memberships" cols={[['Company', 'max-md:w-full'], ['Covers', 'max-md:w-full'], ['Term', 'text-body max-md:w-full max-md:text-sm'], ['Monthly fee', 'md:text-right'], ['Status', 'max-md:ml-auto md:text-right']]} rows={rows.map(m => ({ key: m.id, cells: [<Who key="w" name={m.companies.name} sub={m.ref} href={`/staff/memberships/${m.id}/`} />, <span key="c">{m.description}{m.membership_spaces.length > 0 && <span className="block text-sm text-body">{spaceNames(m)}</span>}{m.follow_up && <span className="mt-1 block text-sm font-semibold text-warn">{m.follow_up}</span>}</span>, `${fmtDate(m.start_date)} to ${fmtDate(m.end_date)}`, <span key="p"><strong className="font-semibold tabular-nums">{money(m.quantity * m.price_paise)}</strong><span className="text-sm text-body md:block"> + GST</span></span>, <Badge key="b" value={membershipState(m) === 'sent' ? 'pending' : membershipState(m)} />] }))} /></Card> : <Empty>No memberships here.</Empty>}
    </>
  )
}
