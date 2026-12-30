import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, Field, H2, input, PageTitle, Table, Who } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, money, whenText } from '@/lib/format'
import { netPaid } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'
import { decideCancellation } from '../../actions'

export default async function Cancellations() {
  await requireStaff()
  const { data, error } = await (await userClient()).from('cancellation_requests').select('*, bookings(id, ref, customer_name, during, amount_paise, space_types(name), payments(kind, amount_paise))').order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error(error.message)
  const open = data.filter(r => r.status === 'pending'), past = data.filter(r => r.status !== 'pending')
  return (
    <>
      <PageTitle sub={open.length ? `${open.length} waiting for a decision. You choose the refund each time.` : 'Requests from customers appear here.'}>Cancellations</PageTitle>
      {open.length ? <div className="space-y-4">{open.map(r => { const b = r.bookings, paid = netPaid(b.payments); return (
        <Card key={r.id} title={<Link href={`/staff/bookings/${b.id}/`} className="hover:text-brand-dark hover:underline">{b.ref}, {b.customer_name}</Link>} action={<Badge value="pending" />}><p className="text-body">{b.space_types.name}, {whenText(b.during)}. Paid <strong className="text-ink">{money(paid)}</strong>.</p><blockquote className="my-4 rounded-lg bg-mist px-4 py-3">{r.reason}</blockquote>
          <ActionForm action={decideCancellation} className="grid items-end gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={r.id} /><Field label="Refund in rupees"><input name="refund" inputMode="decimal" defaultValue={0} className={input} /></Field><Field label="Note to the customer (optional)"><input name="note" maxLength={1000} className={input} /></Field><div className="flex gap-3 sm:col-span-2"><button name="answer" value="approve" className={btn}>Approve and cancel</button><button name="answer" value="decline" className={btnQuiet}>Decline</button></div></ActionForm></Card>) })}</div> : <Empty>No requests waiting.</Empty>}
      {past.length > 0 && <><H2>Decided</H2><Card flush><Table label="Decided" cols={[['Customer', 'max-md:w-full'], ['Reason', 'max-md:w-full max-md:text-body'], ['Decided', 'text-body max-md:text-sm'], ['Refund'], ['Answer', 'max-md:ml-auto']]} rows={past.map(r => ({ key: r.id, cells: [<Who key="w" name={r.bookings.customer_name} sub={r.bookings.ref} href={`/staff/bookings/${r.bookings.id}/`} />, r.reason, fmtBoth(r.decided_at), r.refund_paise > 0 ? money(r.refund_paise) : 'None', <Badge key="b" value={r.status} />] }))} /></Card></>}
    </>
  )
}
