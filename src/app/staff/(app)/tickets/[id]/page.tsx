import Link from 'next/link'
import { notFound } from 'next/navigation'
import { replyTicket } from '@/app/community-actions'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Field, input, PageTitle, Rows, textLink } from '@/components/app/kit'
import { Thread } from '@/components/app/thread'
import { requireStaff } from '@/lib/auth'
import { categoryName, type Message } from '@/lib/desk'
import { fmtBoth } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'
import { updateTicket } from '../../../desk-actions'

type Row = { ref: string; category: string; subject: string; status: string; assigned_to: string | null; user_id: string | null; created_at: string; customer: { full_name: string | null; phone: string | null } | null; ticket_messages: Message[] }

export default async function Ticket({ params }: PageProps<'/staff/tickets/[id]'>) {
  const me = await requireStaff(), { id } = await params, db = await userClient()
  const [{ data }, staff] = await Promise.all([
    db.from('tickets').select('ref, category, subject, status, assigned_to, user_id, created_at, customer:profiles!tickets_user_id_fkey(full_name, phone), ticket_messages(id, from_staff, internal, body, created_at, profiles(full_name))').eq('id', id).order('id', { referencedTable: 'ticket_messages' }).maybeSingle(),
    db.from('profiles').select('id, full_name').in('role', ['reception', 'admin']).order('full_name'),
  ])
  if (!data) notFound()
  if (staff.error) throw new Error(staff.error.message)
  const t = data as unknown as Row, hidden = <input type="hidden" name="id" value={id} />
  return (
    <>
      <PageTitle path={[['Support', '/staff/tickets/']]} here={t.ref} sub={`${t.ref}, ${categoryName(t.category).toLowerCase()}, ${t.user_id ? t.customer?.full_name ?? 'Customer' : 'raised by staff'}`} action={<Badge value={t.status} />}>{t.subject}</PageTitle>
      <div className="grid items-start gap-6 xl:grid-cols-[1.75fr_1fr]">
        <div className="min-w-0 space-y-5"><Thread messages={t.ticket_messages} customer={t.customer?.full_name ?? 'Customer'} />
          <Card title={t.user_id ? 'Reply' : 'Add a note'}><ActionForm key={t.ticket_messages.length} action={replyTicket} className="grid gap-3">{hidden}<Field label="Message"><textarea name="body" rows={4} maxLength={4000} className={input} /></Field><div className="flex flex-wrap gap-3">{t.user_id ? <><button name="send" value="reply" className={btn}>Send to customer</button><button name="send" value="note" className={btnQuiet}>Save as staff note</button></> : <button className={btn}>Add</button>}</div></ActionForm></Card></div>
        <Card title="Details"><Rows items={[['Number', t.ref], ['About', categoryName(t.category)], ['From', t.user_id ? <Link key="c" href={`/staff/pass/${t.user_id}/`} className={textLink}>{t.customer?.full_name ?? 'Customer'}</Link> : 'Staff'], ['Phone', t.customer?.phone && <a href={`tel:${t.customer.phone}`} className={textLink}>{t.customer.phone}</a>], ['Opened', fmtBoth(t.created_at)]]} />
          <ActionForm key={`${t.status}${t.assigned_to}`} action={updateTicket} className="mt-4 grid gap-3">{hidden}<Field label="Status"><select name="status" defaultValue={t.status} className={input}><option value="open">Open, to answer</option><option value="answered">Waiting for customer</option><option value="resolved">Resolved</option></select></Field><Field label="Who is handling it"><select name="assigned" defaultValue={t.assigned_to ?? ''} className={input}><option value="">Nobody yet</option>{staff.data.map(s => <option key={s.id} value={s.id}>{s.full_name ?? 'No name'}{s.id === me.id && ' (you)'}</option>)}</select></Field><button className={btnQuiet}>Save</button></ActionForm></Card>
      </div>
    </>
  )
}
