import Link from 'next/link'
import { Badge, Card, Empty, PageTitle } from '@/components/app/kit'
import { TicketForm } from '@/components/app/ticket-form'
import { requireMe } from '@/lib/auth'
import { getContact } from '@/lib/content'
import { categoryName } from '@/lib/desk'
import { fmtBoth } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Support() {
  const me = await requireMe('/account/support/')
  const site = await getContact()
  const { data, error } = await (await userClient()).from('tickets').select('id, ref, category, subject, status, updated_at').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(100)
  if (error) throw new Error(error.message)
  return (
    <>
      <PageTitle>Support</PageTitle>
      <Card title="Ask our team"><TicketForm /><p className="mt-4 text-sm text-body">Urgent? Call reception on <a href={site.phoneHref} className="font-semibold text-brand">{site.phone}</a>.</p></Card>
      <h2 className="mt-8 mb-3 text-lg">Your requests</h2>
      {data.length ? <ul className="space-y-3">{data.map(t => <li key={t.id}><Link href={`/account/support/${t.id}/`} className="flex items-center justify-between gap-4 border border-black/10 bg-white p-4 hover:border-brand"><span className="min-w-0"><span className="block font-semibold break-words">{t.subject}</span><span className="text-sm text-body">{t.ref} · {categoryName(t.category)} · {fmtBoth(t.updated_at)}</span></span><Badge value={t.status} /></Link></li>)}</ul> : <Empty>You have not asked for anything yet.</Empty>}
    </>
  )
}
