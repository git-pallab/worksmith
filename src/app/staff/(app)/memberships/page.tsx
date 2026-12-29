import Link from 'next/link'
import { Badge, btn, Empty, PageTitle, Tabs } from '@/components/app/kit'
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
      <PageTitle action={me.role === 'admin' && <Link href="/staff/memberships/new/" className={btn}>New membership</Link>}>Memberships</PageTitle>
      <Tabs current={show} items={Object.entries(tabs).map(([key, label]) => ({ key, label, href: `/staff/memberships/?show=${key}` }))} />
      {rows.length ? <ul className="space-y-2">{rows.map(m => <li key={m.id}><Link href={`/staff/memberships/${m.id}/`} className="flex items-center justify-between gap-4 border border-black/10 bg-white p-4 hover:border-brand"><span className="min-w-0"><span className="block font-semibold">{m.companies.name}</span><span className="block text-sm text-body">{m.description}{m.membership_spaces.length > 0 && `: ${spaceNames(m)}`}</span><span className="block text-sm text-body">{m.ref} · {fmtDate(m.start_date)} to {fmtDate(m.end_date)}</span>{m.follow_up && <span className="mt-1 block text-sm font-medium text-brand">{m.follow_up}</span>}</span><span className="shrink-0 text-right"><Badge value={membershipState(m) === 'sent' ? 'pending' : membershipState(m)} /><span className="mt-1.5 block font-semibold">{money(m.quantity * m.price_paise)}</span><span className="text-sm text-body">a month + GST</span></span></Link></li>)}</ul> : <Empty>No memberships here.</Empty>}
    </>
  )
}
