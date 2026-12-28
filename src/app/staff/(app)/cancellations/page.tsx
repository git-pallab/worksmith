import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, Field, input, PageTitle } from '@/components/app/kit'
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
      <PageTitle>Cancellations</PageTitle>
      {open.length ? <div className="space-y-4">{open.map(r => { const b = r.bookings, paid = netPaid(b.payments); return (
        <Card key={r.id} title={<Link href={`/staff/bookings/${b.id}/`} className="hover:text-brand">{b.ref}: {b.customer_name}</Link>}><p className="text-body">{b.space_types.name}, {whenText(b.during)}. Paid {money(paid)}.</p><p className="my-4 border-l-4 border-black/20 pl-4">{r.reason}</p>
          <ActionForm action={decideCancellation} className="grid items-end gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={r.id} /><Field label="Refund in rupees"><input name="refund" inputMode="decimal" defaultValue={0} className={input} /></Field><Field label="Note to the customer (optional)"><input name="note" maxLength={1000} className={input} /></Field><div className="flex gap-3 sm:col-span-2"><button name="answer" value="approve" className={btn}>Approve and cancel</button><button name="answer" value="decline" className={btnQuiet}>Decline</button></div></ActionForm></Card>) })}</div> : <Empty>No requests waiting.</Empty>}
      {past.length > 0 && <><h2 className="mt-8 mb-3 text-lg">Decided</h2><ul className="space-y-2">{past.map(r => <li key={r.id} className="flex justify-between gap-4 border border-black/10 bg-white p-4"><span><Link href={`/staff/bookings/${r.bookings.id}/`} className="font-semibold hover:text-brand">{r.bookings.ref}: {r.bookings.customer_name}</Link><span className="block text-sm text-body">{fmtBoth(r.decided_at)}. {r.reason}</span></span><span className="text-right"><Badge value={r.status} />{r.refund_paise > 0 && <span className="mt-1 block text-sm">Refund {money(r.refund_paise)}</span>}</span></li>)}</ul></>}
    </>
  )
}
