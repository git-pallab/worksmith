import { Badge, Card, Empty, PageTitle, Table, Tabs, Who } from '@/components/app/kit'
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
      <PageTitle sub={counts[0].count ? `${counts[0].count} to answer. The longest wait comes first.` : 'Nothing to answer right now.'}>Support</PageTitle>
      <Tabs current={current} items={tabs.map(([key, label], i) => ({ key, label, href: `/staff/tickets/?show=${key}`, count: counts[i]?.count ?? undefined }))} />
      <div className="grid items-start gap-6 xl:grid-cols-[1.9fr_1fr]">
        {data.length ? <Card flush><Table label="Support requests" cols={[['Request', 'max-md:w-full'], ['From', 'max-md:text-body'], ['Last message', 'text-body max-md:text-sm'], ['Handled by', 'text-body max-md:text-sm'], ['Status', 'max-md:ml-auto']]} rows={(data as unknown as Row[]).map(t => ({ key: t.id, cells: [<Who key="w" photo={false} name={t.subject} sub={`${t.ref}, ${categoryName(t.category).toLowerCase()}`} href={`/staff/tickets/${t.id}/`} />, t.customer ? t.customer.full_name ?? 'Customer' : 'Staff', fmtBoth(t.updated_at), t.owner ? t.owner.full_name ?? 'Assigned' : <span key="n" className="max-md:hidden">Nobody yet</span>, <Badge key="b" value={t.status} />] }))} /></Card> : <Empty>Nothing here.</Empty>}
        <Card title="New request"><p className="mb-4 text-[0.95rem] text-body">For problems the team notices itself. Customers do not see these.</p><TicketForm staff /></Card>
      </div>
    </>
  )
}
