import Link from 'next/link'
import { Badge, Card, Empty, PageTitle, Tabs } from '@/components/app/kit'
import { TicketForm } from '@/components/app/ticket-form'
import { requireStaff } from '@/lib/auth'
import { categoryName } from '@/lib/desk'
import { fmtBoth } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

type Row = { id: string; ref: string; category: string; subject: string; status: string; updated_at: string; customer: { full_name: string | null } | null; owner: { full_name: string | null } | null }
const tabs = [['open', 'To answer'], ['answered', 'Waiting for customer'], ['resolved', 'Resolved']]

export default async function Tickets({ searchParams }: PageProps<'/staff/tickets'>) {
  await requireStaff()
  const { show } = await searchParams, current = tabs.find(([k]) => k === show)?.[0] ?? 'open', db = await userClient()
  const [{ data, error }, ...counts] = await Promise.all([
    // The longest wait comes first, except in the history.
    db.from('tickets').select('id, ref, category, subject, status, updated_at, customer:profiles!tickets_user_id_fkey(full_name), owner:profiles!tickets_assigned_to_fkey(full_name)').eq('status', current).order('updated_at', { ascending: current !== 'resolved' }).limit(200),
    ...['open', 'answered'].map(s => db.from('tickets').select('id', { count: 'exact', head: true }).eq('status', s)),
  ])
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle>Tickets</PageTitle>
      <Tabs current={current} items={tabs.map(([key, label], i) => ({ key, label, href: `/staff/tickets/?show=${key}`, count: counts[i]?.count ?? undefined }))} />
      <div className="grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        {data.length ? <ul className="space-y-2">{(data as unknown as Row[]).map(t => <li key={t.id}><Link href={`/staff/tickets/${t.id}/`} className="flex items-center justify-between gap-4 border border-black/10 bg-white p-4 hover:border-brand"><span className="min-w-0"><span className="block font-semibold break-words">{t.subject}</span><span className="block text-sm text-body">{t.customer ? t.customer.full_name ?? 'Customer' : 'Raised by staff'} · {categoryName(t.category)}</span><span className="text-sm text-body">{t.ref} · {fmtBoth(t.updated_at)}{t.owner && ` · ${t.owner.full_name ?? 'Assigned'}`}</span></span><Badge value={t.status} /></Link></li>)}</ul> : <Empty>Nothing here.</Empty>}
        <Card title="New ticket"><p className="mb-4 text-sm text-body">For issues the team notices itself. Customers do not see these.</p><TicketForm staff /></Card>
      </div>
    </>
  )
}
