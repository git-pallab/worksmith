import Link from 'next/link'
import { notFound } from 'next/navigation'
import { setBookingBilling } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnDanger, btnDark, btnQuiet, Card, Chip, Field, input, Note, PageTitle, Rows, textLink, Who } from '@/components/app/kit'
import { Icon } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, isoDay, money, parseRange, payMethod, whenText, words } from '@/lib/format'
import { netPaid, type Payment } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'
import { checkIn, moveBooking, recordPayment, staffCancel } from '../../../actions'

export default async function Booking({ params }: PageProps<'/staff/bookings/[id]'>) {
  await requireStaff()
  const { id } = await params, db = await userClient()
  const { data: b } = await db.from('bookings').select('*, space_types(name, pool), booking_items(id, space_id, spaces(name, space_type)), payments(*), cancellation_requests(*), invoices(id, number, kind, replaced_by), memberships(id, ref)').eq('id', id).maybeSingle()
  if (!b) notFound()
  const items = b.booking_items as { id: string; space_id: string; spaces: { name: string; space_type: string } }[], payments = b.payments as Payment[], invoices = (b.invoices as { id: string; number: string; kind: string }[]).sort((x, y) => x.number.localeCompare(y.number))
  const paid = netPaid(payments), { start, end } = parseRange(b.during), now = new Date(), open = b.status === 'confirmed'
  const { data: busy } = open ? await db.from('booking_items').select('space_id').eq('active', true).overlaps('during', b.during) : { data: [] }
  const { data: same } = open && items[0] ? await db.from('spaces').select('id, name').eq('space_type', items[0].spaces.space_type).eq('active', true).order('name') : { data: [] }
  const taken = new Set(busy?.map(x => x.space_id)), free = (same ?? []).filter(x => !taken.has(x.id)).sort((x, y) => x.name.localeCompare(y.name, 'en', { numeric: true }))
  const pending = (b.cancellation_requests as { status: string }[]).some(r => r.status === 'pending')
  const due = open ? Math.max(0, b.amount_paise - paid) : 0, ready = open && !b.checked_in_at && isoDay(start) <= isoDay(now) && end > now, places = items.map(i => i.spaces.name).join(', ')
  return (
    <>
      <PageTitle path={[['Bookings', '/staff/bookings/']]} here={b.ref} sub={`${b.space_types.name}, ${whenText(b.during)}`} action={<><Badge value={b.status} />{b.checked_in_at && <Chip tone="green" icon="check">Checked in</Chip>}{ready && <ActionForm action={checkIn}><input type="hidden" name="id" value={id} /><button className={btn}><Icon name="check" className="size-4.5" />Check in</button></ActionForm>}</>}>{b.ref}, {b.customer_name}</PageTitle>
      {pending && <Note className="mb-5" icon="undo-2" action={<Link href="/staff/cancellations/" className={btnDark}>Review the request</Link>}><strong>The customer has asked to cancel.</strong></Note>}
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-5">
          {due > 0 && <section className="rounded-xl bg-warn-soft p-5"><h2 className="mb-3.5 flex items-center gap-2.5 text-[1.0625rem] text-warn"><Icon name="triangle-alert" />{money(due)} is still to pay</h2><ActionForm action={recordPayment} className="grid items-end gap-3 sm:grid-cols-[1fr_1.4fr_auto]"><input type="hidden" name="id" value={id} /><Field label="Paid by"><select name="method" className={input}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></Field><Field label="Reference (optional)"><input name="reference" maxLength={120} className={input} /></Field><button className={btnDark}>Record {money(due)}</button></ActionForm></section>}
          <Card title="Booking"><Rows wide items={[['Space', b.space_types.name], ['Place', places], ['When', whenText(b.during)], ['Booked', `${fmtBoth(b.created_at)}, ${words(b.source)}`], ['Checked in', b.checked_in_at && fmtBoth(b.checked_in_at)], ['Notes', b.notes]]} /></Card>
          <Card title="Payment" action={open && b.amount_paise > 0 && due === 0 && <Chip tone="green" icon="check">Paid</Chip>}><Rows items={[['Total', money(b.amount_paise)], ['GST included', b.gst_paise > 0 && money(b.gst_paise)], ['Included hours used', b.memberships && <Link href={`/staff/memberships/${b.memberships.id}/`} className={textLink}>{b.covered_hours} from {b.memberships.ref}</Link>], ['Invoice to', b.billing_gstin && `${b.billing_name}, ${b.billing_gstin}`], ...invoices.map(i => [i.kind === 'invoice' ? 'Invoice' : 'Credit note', <Link key={i.id} href={`/staff/invoices/${i.id}/`} className={textLink}>{i.number}</Link>] as [string, React.ReactNode]), ...payments.map(p => [`${words(p.kind)} (${payMethod(p.method)}), ${fmtBoth(p.created_at)}`, `${p.kind === 'refund' ? '−' : ''}${money(p.amount_paise)}`] as [string, string])]} />
            {open && !invoices.length && b.amount_paise > 0 && <details className="mt-3 border-t border-line pt-2"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Invoice to a business (GSTIN)</summary><ActionForm action={setBookingBilling} className="grid gap-3"><input type="hidden" name="id" value={id} /><BillingFields value={{ billing_name: b.billing_name, gstin: b.billing_gstin, billing_address: b.billing_address }} /><button className={btnQuiet}>Save invoice details</button></ActionForm></details>}</Card>
          {open && free.length > 0 && <Card title={items.length > 1 ? 'Move to other desks' : 'Move to another place'}><ul className="divide-y divide-line">{items.map(i => <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"><span className="font-semibold">{i.spaces.name}</span><ActionForm action={moveBooking} className="flex flex-wrap gap-2"><input type="hidden" name="item" value={i.id} /><select name="space" aria-label={`Move ${i.spaces.name} to`} className={`${input} w-auto!`}>{free.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select><button className={btnQuiet}>Move</button></ActionForm></li>)}</ul></Card>}
        </div>
        <div className="min-w-0 space-y-5">
          <Card title="Customer"><Who name={b.customer_name} sub={b.customer_email} />{(b.customer_phone || b.customer_email) && <div className="mt-4 flex flex-wrap gap-2">{b.customer_phone && <a href={`tel:${b.customer_phone}`} className={btnQuiet}><Icon name="phone" className="size-4.5" />{b.customer_phone}</a>}{b.customer_email && <a href={`mailto:${b.customer_email}`} className={btnQuiet}><Icon name="mail" className="size-4.5" />Email</a>}{b.user_id && <Link href={`/staff/pass/${b.user_id}/`} className={btnQuiet}><Icon name="user-round" className="size-4.5" />Profile</Link>}</div>}</Card>
          {open && !pending && <Card title="Cancel this booking"><ActionForm action={staffCancel} confirm="Cancel this booking?" className="grid gap-3"><input type="hidden" name="id" value={id} /><Field label="Reason"><input name="reason" className={input} /></Field><Field label={`Refund in rupees (up to ${money(paid)})`}><input name="refund" inputMode="decimal" defaultValue="0" className={input} /></Field><button className={btnDanger}><Icon name="calendar-x" className="size-4.5" />Cancel booking</button></ActionForm></Card>}
        </div>
      </div>
    </>
  )
}
