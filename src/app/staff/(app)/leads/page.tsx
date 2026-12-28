import Link from 'next/link'
import { Badge, Empty, PageTitle, Tabs } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, words } from '@/lib/format'
import { leadStatuses } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

export default async function Leads({ searchParams }: PageProps<'/staff/leads'>) {
  await requireStaff()
  const { status } = await searchParams, current = leadStatuses.includes(String(status)) ? String(status) : 'all'
  let q = (await userClient()).from('leads').select('id, kind, status, name, email, phone, company, team_size, created_at, space_types(name)').order('created_at', { ascending: false }).limit(200)
  if (current !== 'all') q = q.eq('status', current)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle>Leads</PageTitle>
      <Tabs current={current} items={['all', ...leadStatuses].map(k => ({ key: k, label: words(k), href: k === 'all' ? '/staff/leads/' : `/staff/leads/?status=${k}` }))} />
      {data.length ? <ul className="space-y-2">{data.map(l => <li key={l.id}><Link href={`/staff/leads/${l.id}/`} className="flex flex-wrap items-center justify-between gap-3 border border-black/10 bg-white p-4 hover:border-brand"><span><span className="block font-semibold">{l.name}{l.company && <span className="font-normal text-body">, {l.company}</span>}</span><span className="block text-sm text-body">{[words(l.kind) + ' request', (l.space_types as unknown as { name: string } | null)?.name, l.team_size && `${l.team_size} ${l.team_size === 1 ? 'person' : 'people'}`].filter(Boolean).join(' · ')}</span><span className="text-sm text-body">{fmtBoth(l.created_at)}</span></span><Badge value={l.status} /></Link></li>)}</ul> : <Empty>No leads here.</Empty>}
    </>
  )
}
