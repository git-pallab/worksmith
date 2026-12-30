import Link from 'next/link'
import { notFound } from 'next/navigation'
import { addBookingNote, setNoShow } from '@/app/staff/calendar-actions'
import { setBookingBilling } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { ChangeBox } from '@/components/app/change-form'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnDanger, btnDark, btnQuiet, Card, Chip, Field, input, Note, PageTitle, Rows, textLink, Who } from '@/components/app/kit'
import { Icon, type IconName } from '@/components/icon'
import { requireStaff } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'
import { fmtBoth, hourOn, isoDay, money, parseRange, payMethod, whenText, words } from '@/lib/format'
import { netPaid, type Payment } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'
import { checkIn, moveBooking, recordPayment, staffCancel } from '../../../actions'

type By = { profiles: { full_name: string | null } | null }
type Event = By & { event: string; created_at: string; detail: { from?: string; to?: string; places_from?: string; places_to?: string; price_from?: number; price_to?: number; refund?: number; text?: string } }
type Step = { at: string; icon: IconName; title: React.ReactNode; by?: string | null }

/** Everything that happened to a booking, newest first. */
function history(b: { created_at: string; source: string; checked_in_at: string | null; author: By['profiles'] }, payments: (Payment & By)[], events: Event[], cancels: { status: string; reason: string; created_at: string; decided_at: string | null }[], changes: { status: string; during: string; created_at: string; decided_at: string | null }[]): Step[] {
  const what = (e: Event): [IconName, React.ReactNode] => {
    const d = e.detail
    if (e.event === 'note') return ['pen-line', <span key="n" className="font-normal whitespace-pre-line">{d.text}</span>]
    if (e.event === 'no_show') return ['user-x', 'Marked as a no-show']
    if (e.event === 'no_show_undone') return ['undo-2', 'No-show taken back']
    const parts = [d.from !== d.to && `from ${whenText(d.from!)} to ${whenText(d.to!)}`, d.places_from !== d.places_to && `from ${d.places_from} to ${d.places_to}`, d.price_from !== d.price_to && `price from ${money(d.price_from!)} to ${money(d.price_to!)}`].filter(Boolean)
    return ['calendar-clock', `${e.event === 'moved' ? 'Moved' : 'Changed'} ${parts.join(', ')}`]
  }
  return [
    { at: b.created_at, icon: 'ticket' as const, title: b.source === 'online' ? 'Booked on the website' : 'Booked at the front desk', by: b.author?.full_name },
    ...payments.map(p => ({ at: p.created_at, icon: p.kind === 'refund' ? 'undo-2' as const : 'receipt-indian-rupee' as const, title: `${p.kind === 'refund' ? 'Refunded' : 'Paid'} ${money(p.amount_paise)}, ${payMethod(p.method)}`, by: p.profiles?.full_name })),
    ...(b.checked_in_at ? [{ at: b.checked_in_at, icon: 'user-round-check' as const, title: 'Checked in' }] : []),
    ...cancels.flatMap(c => [{ at: c.created_at, icon: 'calendar-x' as const, title: `Asked to cancel: ${c.reason}` }, ...(c.decided_at ? [{ at: c.decided_at, icon: 'calendar-x' as const, title: c.status === 'approved' ? 'Cancelled' : 'Cancellation declined' }] : [])]),
    ...changes.flatMap(c => [{ at: c.created_at, icon: 'calendar-clock' as const, title: `Customer asked for ${whenText(c.during)}` }, ...(c.decided_at && c.status === 'declined' ? [{ at: c.decided_at, icon: 'calendar-clock' as const, title: 'Change declined' }] : [])]),
    ...events.map(e => { const [icon, title] = what(e); return { at: e.created_at, icon, title, by: e.profiles?.full_name } }),
  ].sort((x, y) => y.at.localeCompare(x.at))
}

export default async function Booking({ params }: PageProps<'/staff/bookings/[id]'>) {
  await requireStaff()
  const { id } = await params, db = await userClient()
  const { data: b } = await db.from('bookings').select('*, space_types(name, pool, unit), author:profiles!created_by(full_name), booking_items(id, space_id, spaces(name, space_type)), payments(*, profiles(full_name)), booking_events(*, profiles(full_name)), change_requests(id, status, during, created_at, decided_at), cancellation_requests(*), invoices(id, number, kind, replaced_by), memberships(id, ref)').eq('id', id).maybeSingle()
  if (!b) notFound()
  const items = b.booking_items as { id: string; space_id: string; spaces: { name: string; space_type: string } }[], payments = b.payments as (Payment & By)[], invoices = (b.invoices as { id: string; number: string; kind: string }[]).sort((x, y) => x.number.localeCompare(y.number))
  const paid = netPaid(payments), { start, end } = parseRange(b.during), now = new Date(), open = b.status === 'confirmed', hourly = b.space_types.unit === 'hour', gone = !!b.no_show_at
  const { data: busy } = open ? await db.from('booking_items').select('space_id').eq('active', true).overlaps('during', b.during) : { data: [] }
  const many = !hourly && items.length > 1, can = open && !gone && (end > now || isoDay(end) === isoDay(now))
  const { data: rooms } = can && hourly ? await db.from('spaces').select('id, name, capacity, space_types!inner(unit, sort)').eq('active', true).eq('space_types.unit', 'hour') : { data: [] }
  const { data: same } = open && !hourly && items[0] ? await db.from('spaces').select('id, name').eq('space_type', items[0].spaces.space_type).eq('active', true).order('name') : { data: [] }
  const { hours } = await getBookable(), first = isoDay(start)
  const base = hourly ? { space: items[0]?.space_id, day: first, from: Math.floor(hourOn(first, start)), to: Math.ceil(hourOn(first, end)) } : { day: first, end: isoDay(end) }
  const taken = new Set(busy?.map(x => x.space_id)), free = (same ?? []).filter(x => !taken.has(x.id)).sort((x, y) => x.name.localeCompare(y.name, 'en', { numeric: true }))
  const pending = (b.cancellation_requests as { status: string }[]).some(r => r.status === 'pending'), wish = (b.change_requests as { status: string; during: string }[]).find(r => r.status === 'pending')
  const late = open && !b.checked_in_at && !gone && now > (hourly ? new Date(+start + 30 * 60000) : end)
  const steps = history(b, payments, b.booking_events as Event[], b.cancellation_requests, b.change_requests)
  const due = open ? Math.max(0, b.amount_paise - paid) : 0, ready = open && !b.checked_in_at && isoDay(start) <= isoDay(now) && end > now, places = items.map(i => i.spaces.name).join(', ')
  return (
    <>
      <PageTitle path={[['Bookings', '/staff/bookings/']]} here={b.ref} sub={`${b.space_types.name}, ${whenText(b.during)}`} action={<><Badge value={b.status} />{b.checked_in_at && <Chip tone="green" icon="check">Checked in</Chip>}{gone && <Chip tone="red" icon="user-x">No-show</Chip>}{can && <a href="#change" className={btnQuiet}><Icon name="calendar-clock" className="size-4.5" />Change</a>}{ready && <ActionForm action={checkIn}><input type="hidden" name="id" value={id} /><button className={btn}><Icon name="check" className="size-4.5" />Check in</button></ActionForm>}</>}>{b.ref}, {b.customer_name}</PageTitle>
      {pending && <Note className="mb-5" icon="undo-2" action={<Link href="/staff/cancellations/" className={btnDark}>Review the request</Link>}><strong>The customer has asked to cancel.</strong></Note>}
      {wish && open && <Note className="mb-5" icon="calendar-clock" action={<Link href="/staff/cancellations/" className={btnDark}>Review the request</Link>}><strong>The customer would like {whenText(wish.during)}.</strong></Note>}
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="min-w-0 space-y-5">
          {due > 0 && <section className="rounded-xl bg-warn-soft p-5"><h2 className="mb-3.5 flex items-center gap-2.5 text-[1.0625rem] text-warn"><Icon name="triangle-alert" />{money(due)} is still to pay</h2><ActionForm action={recordPayment} className="grid items-end gap-3 sm:grid-cols-[1fr_1.4fr_auto]"><input type="hidden" name="id" value={id} /><Field label="Paid by"><select name="method" className={input}><option value="cash">Cash</option><option value="upi">UPI</option><option value="card">Card</option><option value="bank_transfer">Bank transfer</option></select></Field><Field label="Reference (optional)"><input name="reference" maxLength={120} className={input} /></Field><button className={btnDark}>Record {money(due)}</button></ActionForm></section>}
          <Card title="Booking"><Rows wide items={[['Space', b.space_types.name], ['Place', places], ['When', whenText(b.during)], ['Booked', `${fmtBoth(b.created_at)}, ${words(b.source)}`], ['Checked in', b.checked_in_at && fmtBoth(b.checked_in_at)], ['Notes', b.notes]]} /></Card>
          <Card title="Payment" action={open && b.amount_paise > 0 && due === 0 && <Chip tone="green" icon="check">Paid</Chip>}><Rows items={[['Total', money(b.amount_paise)], ['GST included', b.gst_paise > 0 && money(b.gst_paise)], ['Included hours used', b.memberships && <Link href={`/staff/memberships/${b.memberships.id}/`} className={textLink}>{b.covered_hours} from {b.memberships.ref}</Link>], ['Invoice to', b.billing_gstin && `${b.billing_name}, ${b.billing_gstin}`], ...invoices.map(i => [i.kind === 'invoice' ? 'Invoice' : 'Credit note', <Link key={i.id} href={`/staff/invoices/${i.id}/`} className={textLink}>{i.number}</Link>] as [string, React.ReactNode]), ...payments.map(p => [`${words(p.kind)} (${payMethod(p.method)}), ${fmtBoth(p.created_at)}`, `${p.kind === 'refund' ? '−' : ''}${money(p.amount_paise)}`] as [string, string])]} />
            {open && !invoices.length && b.amount_paise > 0 && <details className="mt-3 border-t border-line pt-2"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Invoice to a business (GSTIN)</summary><ActionForm action={setBookingBilling} className="grid gap-3"><input type="hidden" name="id" value={id} /><BillingFields value={{ billing_name: b.billing_name, gstin: b.billing_gstin, billing_address: b.billing_address }} /><button className={btnQuiet}>Save invoice details</button></ActionForm></details>}</Card>
          {many && open && !gone && free.length > 0 && <Card title={items.length > 1 ? 'Move to other desks' : 'Move to another place'}><ul className="divide-y divide-line">{items.map(i => <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"><span className="font-semibold">{i.spaces.name}</span><ActionForm action={moveBooking} className="flex flex-wrap gap-2"><input type="hidden" name="item" value={i.id} /><select name="space" aria-label={`Move ${i.spaces.name} to`} className={`${input} w-auto!`}>{free.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select><button className={btnQuiet}>Move</button></ActionForm></li>)}</ul></Card>}
          <Card title="History"><ol className="space-y-3.5">{steps.map((s, n) => <li key={n} className="flex gap-3"><Icon name={s.icon} className="mt-0.5 size-5 text-body" /><div className="min-w-0"><p className="font-semibold wrap-anywhere">{s.title}</p><p className="text-sm text-body">{fmtBoth(s.at)}{s.by && `, by ${s.by}`}</p></div></li>)}</ol>
            <ActionForm key={steps.length} action={addBookingNote} className="mt-5 grid items-end gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_auto]"><input type="hidden" name="id" value={id} /><Field label="Note for the team"><input name="note" maxLength={1000} className={input} /></Field><button className={btnQuiet}>Add note</button><p className="text-sm text-body sm:col-span-2">Customers never see the history or the notes.</p></ActionForm></Card>
        </div>
        <div className="min-w-0 space-y-5">
          <Card title="Customer"><Who name={b.customer_name} sub={b.customer_email} />{(b.customer_phone || b.customer_email) && <div className="mt-4 flex flex-wrap gap-2">{b.customer_phone && <a href={`tel:${b.customer_phone}`} className={btnQuiet}><Icon name="phone" className="size-4.5" />{b.customer_phone}</a>}{b.customer_email && <a href={`mailto:${b.customer_email}`} className={btnQuiet}><Icon name="mail" className="size-4.5" />Email</a>}{b.user_id && <Link href={`/staff/pass/${b.user_id}/`} className={btnQuiet}><Icon name="user-round" className="size-4.5" />Profile</Link>}</div>}</Card>
          {can && <section id="change" className="scroll-mt-24"><Card title="Change this booking"><ChangeBox key={b.during + items.map(i => i.space_id).join()} id={id} base={base} hours={hours} started={!!b.checked_in_at} places={hourly ? (rooms as unknown as { id: string; name: string; capacity: number; space_types: { sort: number } }[]).sort((x, y) => x.space_types.sort - y.space_types.sort || x.name.localeCompare(y.name, 'en', { numeric: true })).map(r => ({ id: r.id, name: r.name, note: `${r.capacity} seats` })) : many ? [] : free} /></Card></section>}
          {(late || gone) && <Card title={gone ? 'Marked as a no-show' : 'If nobody comes'}><p className="mb-3.5 text-[0.95rem] text-body">{gone ? 'If they come after all, check them in. The place is given back if it is still free.' : 'The place can then be booked by someone else for the rest of the time. Payments stay as they are.'}</p><ActionForm action={setNoShow}><input type="hidden" name="id" value={id} /><input type="hidden" name="on" value={gone ? 'no' : 'yes'} /><button className={`${btnQuiet} w-full`}>{gone ? 'Take back the no-show' : 'Mark as no-show'}</button></ActionForm></Card>}
          {open && !pending && <Card title="Cancel this booking"><ActionForm action={staffCancel} confirm="Cancel this booking?" className="grid gap-3"><input type="hidden" name="id" value={id} /><Field label="Reason"><input name="reason" className={input} /></Field><Field label={`Refund in rupees (up to ${money(paid)})`}><input name="refund" inputMode="decimal" defaultValue="0" className={input} /></Field><button className={btnDanger}><Icon name="calendar-x" className="size-4.5" />Cancel booking</button></ActionForm></Card>}
        </div>
      </div>
    </>
  )
}
