import { Badge, Card, Empty, H2, PageTitle, Table, Who } from '@/components/app/kit'
import { LeadViews } from '@/components/app/lead-views'
import { TourForm } from '@/components/app/tour-form'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, fmtDate } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Tours() {
  await requireStaff()
  const { data, error } = await (await userClient()).from('tours').select('*, leads(name, phone)').order('preferred_date', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const open = data.filter(t => ['requested', 'confirmed'].includes(t.status)).reverse(), past = data.filter(t => !open.includes(t))
  const when = (t: (typeof data)[number]) => t.scheduled_at ? fmtBoth(t.scheduled_at) : `Asked for ${fmtDate(t.preferred_date)}, ${t.preferred_window}`
  return (
    <>
      <PageTitle path={[['Leads and tours', '/staff/leads/']]} sub={open.length ? `${open.length} open` : undefined} action={<LeadViews current="tours" />}>Tours</PageTitle>
      {open.length ? <Card flush><ul className="divide-y divide-line">{open.map(t => <li key={t.id} className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 p-5"><div className="min-w-56 flex-1"><Who name={t.leads.name} sub={when(t)} href={`/staff/leads/${t.lead_id}/`} /><div className="mt-2.5 flex flex-wrap items-center gap-3 text-[0.95rem]"><Badge value={t.status} />{t.leads.phone && <a href={`tel:${t.leads.phone}`} className="relative z-1 font-semibold text-brand-dark hover:underline">{t.leads.phone}</a>}</div></div><TourForm tour={t} /></li>)}</ul></Card> : <Empty>No open tours.</Empty>}
      {past.length > 0 && <><H2>Past</H2><Card flush><Table label="Past tours" cols={[['Who', 'max-md:w-full'], ['When', 'text-body'], ['Status', 'max-md:ml-auto']]} rows={past.map(t => ({ key: t.id, cells: [<Who key="w" name={t.leads.name} href={`/staff/leads/${t.lead_id}/`} />, when(t), <Badge key="b" value={t.status} />] }))} /></Card></>}
    </>
  )
}
