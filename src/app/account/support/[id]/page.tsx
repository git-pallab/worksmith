import Link from 'next/link'
import { notFound } from 'next/navigation'
import { closeTicket, replyTicket } from '@/app/community-actions'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Field, input, PageTitle } from '@/components/app/kit'
import { Thread } from '@/components/app/thread'
import { requireMe } from '@/lib/auth'
import { categoryName, type Message } from '@/lib/desk'
import { userClient } from '@/lib/supabase/server'

export default async function Ticket({ params }: PageProps<'/account/support/[id]'>) {
  const { id } = await params, me = await requireMe(`/account/support/${id}/`)
  const { data: t } = await (await userClient()).from('tickets').select('id, ref, category, subject, status, ticket_messages(id, from_staff, internal, body, created_at)').eq('id', id).eq('user_id', me.id).order('id', { referencedTable: 'ticket_messages' }).maybeSingle()
  if (!t) notFound()
  const messages = t.ticket_messages as unknown as Message[], done = t.status === 'resolved'
  return (
    <div className="space-y-5">
      <PageTitle action={<Badge value={t.status} />}>{t.subject}</PageTitle>
      <p className="text-sm text-body">{t.ref} · {categoryName(t.category)}</p>
      <Thread messages={messages} />
      <Card title={done ? 'Still not solved?' : 'Reply'}><ActionForm key={messages.length} action={replyTicket} className="grid gap-3"><input type="hidden" name="id" value={id} /><Field label="Message"><textarea name="body" rows={4} maxLength={4000} className={input} /></Field><button className={btn}>{done ? 'Send and reopen' : 'Send'}</button></ActionForm>
        {!done && <ActionForm action={closeTicket} className="mt-3 grid"><input type="hidden" name="id" value={id} /><button className={btnQuiet}>This is solved</button></ActionForm>}</Card>
      <Link href="/account/support/" className="inline-block py-2 font-semibold text-brand">Back to all requests</Link>
    </div>
  )
}
