import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { Badge, btn, btnQuiet, Card, Empty, Field, H2, input, PageTitle, Table, Who } from '@/components/app/kit'
import { requireStaff } from '@/lib/auth'
import { fmtBoth, isoDay, money, parseRange, whenText } from '@/lib/format'
import { netPaid } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'
import { decideCancellation } from '../../actions'
import { decideChange } from '../../calendar-actions'
import type { ChangeCheck } from '@/lib/calendar'
import { explain } from '@/lib/result'

export default async function Cancellations() {
  await requireStaff()
  const db = await userClient(), changes = await db.from('change_requests').select('*, bookings(id, ref, customer_name, during, space_types(name, unit), booking_items(spaces(name)))').order('created_at', { ascending: false }).limit(100)
  if (changes.error) throw new Error(changes.error.message)
  // What each change would mean now: is it still free, and does the price change?
  const wanted = await Promise.all(changes.data.filter(r => r.status === 'pending').map(async r => {
    const { start, end } = parseRange(r.during), hourly = r.bookings.space_types.unit === 'hour', clock = (d: Date) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(d)
    const { data, error } = await db.rpc('change_booking', { p_booking: r.booking_id, p_start: isoDay(start), p_end: hourly ? null : isoDay(end), p_from: hourly ? clock(start) : null, p_to: hourly ? clock(end) : null, p_check: true })
    return { ...r, check: data as ChangeCheck | null, problem: error ? explain(error) : '' }
  })), decided = changes.data.filter(r => r.status !== 'pending')
  const { data, error } = await db.from('cancellation_requests').select('*, bookings(id, ref, customer_name, during, amount_paise, space_types(name), payments(kind, amount_paise))').order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error(error.message)
  const open = data.filter(r => r.status === 'pending'), past = data.filter(r => r.status !== 'pending')
  return (
    <>
      <PageTitle sub="Customers ask here for another time, or to cancel. You decide each one.">Booking requests</PageTitle>
      <section id="changes" className="scroll-mt-24"><H2 className="mt-0">Changes{wanted.length > 0 && ` (${wanted.length})`}</H2>
        {wanted.length ? <div className="space-y-4">{wanted.map(r => { const c = r.check, moves = c && c.new_price !== c.old_price; return (
          <Card key={r.id} title={<Link href={`/staff/bookings/${r.bookings.id}/`} className="inline-block py-0.5 hover:text-brand-dark hover:underline">{r.bookings.ref}, {r.bookings.customer_name}</Link>} action={<Badge value="pending" />}>
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2"><div><dt className="text-sm text-body">Now</dt><dd>{whenText(r.bookings.during)}<span className="block text-sm text-body">{r.bookings.booking_items.map((i: { spaces: { name: string } }) => i.spaces.name).join(', ')}</span></dd></div><div><dt className="text-sm text-body">Wanted</dt><dd className="font-semibold">{whenText(r.during)}{c && <span className="block text-sm font-normal text-body">{c.places} is free</span>}</dd></div></dl>
            {r.message && <blockquote className="mt-4 rounded-lg bg-mist px-4 py-3">{r.message}</blockquote>}{r.problem && <p className="mt-4 font-semibold text-brand-dark">This is not possible now: {r.problem}</p>}
            <ActionForm action={decideChange} className="mt-4 space-y-3.5"><input type="hidden" name="id" value={r.id} />
              {moves && <Field label="Price"><select name="price" className={input}><option value="new">New price {money(c.new_price)}: {c.new_price > c.paid ? `${money(c.new_price - c.paid)} to collect` : `${money(c.paid - c.new_price)} refunded`}</option><option value="keep">Keep {money(c.old_price)}</option></select></Field>}
              <Field label="Note to the customer (optional)"><input name="note" maxLength={1000} className={input} /></Field><div className="flex gap-3"><button name="answer" value="approve" disabled={!c} className={btn}>Approve the change</button><button name="answer" value="decline" className={btnQuiet}>Decline</button></div></ActionForm></Card>) })}</div> : <Empty>No changes waiting.</Empty>}</section>
      <H2>Cancellations{open.length > 0 && ` (${open.length})`}</H2>
      {open.length ? <div className="space-y-4">{open.map(r => { const b = r.bookings, paid = netPaid(b.payments); return (
        <Card key={r.id} title={<Link href={`/staff/bookings/${b.id}/`} className="inline-block py-0.5 hover:text-brand-dark hover:underline">{b.ref}, {b.customer_name}</Link>} action={<Badge value="pending" />}><p className="text-body">{b.space_types.name}, {whenText(b.during)}. Paid <strong className="text-ink">{money(paid)}</strong>.</p><blockquote className="my-4 rounded-lg bg-mist px-4 py-3">{r.reason}</blockquote>
          <ActionForm action={decideCancellation} className="grid items-end gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={r.id} /><Field label="Refund in rupees"><input name="refund" inputMode="decimal" defaultValue={0} className={input} /></Field><Field label="Note to the customer (optional)"><input name="note" maxLength={1000} className={input} /></Field><div className="flex gap-3 sm:col-span-2"><button name="answer" value="approve" className={btn}>Approve and cancel</button><button name="answer" value="decline" className={btnQuiet}>Decline</button></div></ActionForm></Card>) })}</div> : <Empty>No cancellations waiting.</Empty>}
      {decided.length > 0 && <><H2>Decided changes</H2><Card flush><Table label="Decided changes" cols={[['Customer', 'max-md:w-full'], ['Wanted', 'max-md:w-full max-md:text-body'], ['Decided', 'text-body max-md:text-sm'], ['Answer', 'max-md:ml-auto']]} rows={decided.map(r => ({ key: r.id, cells: [<Who key="w" name={r.bookings.customer_name} sub={r.bookings.ref} href={`/staff/bookings/${r.bookings.id}/`} />, whenText(r.during), fmtBoth(r.decided_at), <Badge key="b" value={r.status} />] }))} /></Card></>}
      {past.length > 0 && <><H2>Decided cancellations</H2><Card flush><Table label="Decided cancellations" cols={[['Customer', 'max-md:w-full'], ['Reason', 'max-md:w-full max-md:text-body'], ['Decided', 'text-body max-md:text-sm'], ['Refund'], ['Answer', 'max-md:ml-auto']]} rows={past.map(r => ({ key: r.id, cells: [<Who key="w" name={r.bookings.customer_name} sub={r.bookings.ref} href={`/staff/bookings/${r.bookings.id}/`} />, r.reason, fmtBoth(r.decided_at), r.refund_paise > 0 ? money(r.refund_paise) : 'None', <Badge key="b" value={r.status} />] }))} /></Card></>}
    </>
  )
}
