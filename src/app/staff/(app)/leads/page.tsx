import { LeadBoard, type BoardLead } from '@/components/app/lead-board'
import { Badge, Card, Empty, PageTitle, Table, Tabs, Who } from '@/components/app/kit'
import { LeadViews } from '@/components/app/lead-views'
import type { Tone } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, fmtDate, isoDay, words } from '@/lib/format'
import { leadStatuses } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

type Row = { id: string; kind: string; status: string; name: string; company: string | null; team_size: number | null; created_at: string; updated_at: string; space_types: { name: string } | null; tours: { status: string; scheduled_at: string | null; preferred_date: string }[] | { status: string; scheduled_at: string | null; preferred_date: string } | null; quotes: { status: string; valid_until: string }[] }

/** The one thing to know about a lead right now. */
function hint(l: Row, now: Date): [string, Tone] | undefined {
  const tour = [l.tours ?? []].flat().find(t => ['requested', 'confirmed'].includes(t.status)), quote = l.quotes.find(q => q.status === 'sent'), days = Math.floor((+now - +new Date(l.created_at)) / 864e5)
  if (l.status === 'won' || l.status === 'lost') return
  if (tour) return tour.scheduled_at ? [`Tour ${fmtBoth(tour.scheduled_at)}`, 'green'] : [`Tour asked for ${fmtDate(tour.preferred_date)}`, 'amber']
  if (l.quotes.some(q => q.status === 'accepted')) return ['Quote accepted', 'green']
  if (quote) return quote.valid_until < isoDay(now) ? ['Quote has ended', 'red'] : [`Quote until ${fmtDate(quote.valid_until)}`, 'blue']
  if (l.status === 'new') return days ? [`Waiting ${days} day${days > 1 ? 's' : ''}`, 'amber'] : ['Came in today', 'blue']
}

export default async function Leads({ searchParams }: PageProps<'/staff/leads'>) {
  await requireStaff()
  const { status, view } = await searchParams, list = view === 'list' || typeof status === 'string', current = leadStatuses.includes(String(status)) ? String(status) : 'all'
  const db = await userClient(), now = new Date()
  let q = db.from('leads').select('id, kind, status, name, company, team_size, created_at, updated_at, space_types(name), tours(status, scheduled_at, preferred_date), quotes(status, valid_until)').order('created_at', { ascending: false }).limit(300)
  if (!list) q = q.or(`status.in.(new,contacted,tour_scheduled,quote_sent),and(status.eq.won,updated_at.gte.${new Date(+now - 30 * 864e5).toISOString()})`)
  else if (current !== 'all') q = q.eq('status', current)
  const { data, error } = await q
  if (error) throw new Error(error.message)
  const rows = data as unknown as Row[], asks = (l: Row) => [l.space_types?.name ?? `${words(l.kind)} request`, l.team_size && `${l.team_size} ${l.team_size === 1 ? 'person' : 'people'}`].filter(Boolean).join(', ')
  const open = rows.filter(l => !['won', 'lost'].includes(l.status)).length
  return (
    <>
      <PageTitle sub={list ? undefined : open ? `${open} open. Drag a card to another column, or use the menu on the card.` : 'New enquiries from the website appear here.'} action={<LeadViews current={list ? 'list' : 'board'} />}>Leads and tours</PageTitle>
      {list ? <><Tabs current={current} label="Status" items={['all', ...leadStatuses].map(k => ({ key: k, label: words(k), href: k === 'all' ? '/staff/leads/?view=list' : `/staff/leads/?status=${k}` }))} />
        {rows.length ? <Card flush><Table label="Leads" cols={[['Who', 'max-md:w-full'], ['Wants', 'max-md:w-full max-md:text-body'], ['Request'], ['Received', 'text-body max-md:text-sm'], ['Status', 'max-md:ml-auto']]} rows={rows.map(l => ({ key: l.id, cells: [<Who key="w" name={l.name} sub={l.company} href={`/staff/leads/${l.id}/`} />, asks(l), words(l.kind), fmtBoth(l.created_at), <Badge key="b" value={l.status} />] }))} /></Card> : <Empty>No leads here.</Empty>}</>
        : <LeadBoard leads={rows.map((l): BoardLead => ({ id: l.id, name: l.name, company: l.company, status: l.status, text: asks(l), hint: hint(l, now) }))} />}
    </>
  )
}
