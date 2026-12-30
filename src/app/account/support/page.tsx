import { AccountTitle, Badge, Card, Empty, H2, List, ListLink, textLink } from '@/components/app/kit'
import { TicketForm } from '@/components/app/ticket-form'
import { requireMe } from '@/lib/auth'
import { getContact } from '@/lib/content'
import { categoryName } from '@/lib/desk'
import { fmtBoth } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export default async function Support() {
  const me = await requireMe('/account/support/')
  const site = await getContact()
  const { data, error } = await (await userClient()).from('tickets').select('id, category, subject, status, updated_at').eq('user_id', me.id).order('updated_at', { ascending: false }).limit(100)
  if (error) throw new Error(error.message)
  return (
    <>
      <AccountTitle back={['Account', '/account/more/']}>Support</AccountTitle>
      <div className="grid items-start gap-x-6 lg:grid-cols-[1fr_1.1fr]"><Card title="Ask our team"><TicketForm /><p className="mt-4 text-[0.95rem] text-body">Urgent? Call reception on <a href={site.phoneHref} className={textLink}>{site.phone}</a>.</p></Card>
      <section className="min-w-0"><H2 className="mt-7 lg:mt-1">Your requests</H2>
      {data.length ? <List>{data.map(t => <ListLink key={t.id} href={`/account/support/${t.id}/`} title={t.subject} text={`${categoryName(t.category)}, ${fmtBoth(t.updated_at)}`} end={<Badge value={t.status} />} />)}</List> : <Empty>You have not asked for anything yet.</Empty>}</section></div>
    </>
  )
}
