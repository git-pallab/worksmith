import Link from 'next/link'
import { Badge, Empty, PageTitle } from '@/components/app/kit'
import { TourForm } from '@/components/app/tour-form'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, fmtDate } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Tours() {
  await requireStaff()
  const { data, error } = await (await userClient()).from('tours').select('*, leads(name, phone)').order('preferred_date', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const open = data.filter(t => ['requested', 'confirmed'].includes(t.status)).reverse(), past = data.filter(t => !open.includes(t))
  const row = (t: (typeof data)[number]) => <li key={t.id} className="border border-black/10 bg-white p-4"><div className="mb-3 flex justify-between gap-3"><span><Link href={`/staff/leads/${t.lead_id}/`} className="font-semibold hover:text-brand">{t.leads.name}</Link><span className="block text-sm text-body">{t.leads.phone} · {t.scheduled_at ? fmtBoth(t.scheduled_at) : `asked for ${fmtDate(t.preferred_date)}, ${t.preferred_window}`}</span></span><span><Badge value={t.status} /></span></div><TourForm tour={t} /></li>
  return <><PageTitle>Tours</PageTitle>{open.length ? <ul className="space-y-3">{open.map(row)}</ul> : <Empty>No open tours.</Empty>}{past.length > 0 && <><h2 className="mt-8 mb-3 text-lg">Past</h2><ul className="space-y-3">{past.map(row)}</ul></>}</>
}
