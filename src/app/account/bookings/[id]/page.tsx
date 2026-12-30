import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requestCancellation, requestChange, withdrawChange } from '@/app/customer-actions'
import { ActionForm } from '@/components/app/form'
import { AccountTitle, Badge, btnDanger, btnQuiet, Card, Chip, Field, input, Note, Rows, textLink } from '@/components/app/kit'
import { Qr } from '@/components/app/qr'
import { Icon } from '@/components/icon'
import { requireMe } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'
import { fmtBoth, hourLabel, hourOn, isoDay, money, parseRange, payMethod, whenText, words } from '@/lib/format'
import { getContact } from '@/lib/content'
import { hh } from '@/lib/hours'
import { netPaid } from '@/lib/staff'
import { userClient } from '@/lib/supabase/server'

export default async function Booking({ params, searchParams }: PageProps<'/account/bookings/[id]'>) {
  const [{ id }, { new: isNew }] = await Promise.all([params, searchParams])
  const me = await requireMe(`/account/bookings/${id}/`)
  const { data: b } = await (await userClient()).from('bookings').select('*, space_types(name, unit), change_requests(*), booking_items(id, spaces(name)), payments(*), cancellation_requests(*), invoices(id, number, kind)').eq('id', id).eq('user_id', me.id).maybeSingle()
  if (!b) notFound()
  if (b.status === 'held') redirect(`/checkout/${id}/`)
  const requests = (b.cancellation_requests as { id: string; status: string; refund_paise: number | null; staff_note: string | null; created_at: string }[]).sort((a, c) => a.created_at.localeCompare(c.created_at))
  const waiting = requests.some(r => r.status === 'pending'), canCancel = b.status === 'confirmed' && !b.checked_in_at && parseRange(b.during).start > new Date() && !waiting
  const changes = (b.change_requests as { id: string; status: string; during: string; staff_note: string | null; created_at: string }[]).sort((a, c) => a.created_at.localeCompare(c.created_at)), wish = changes.find(c => c.status === 'pending'), answered = changes.filter(c => c.status !== 'pending').at(-1)
  const { start, end } = parseRange(b.during), day = isoDay(start), hourly = b.space_types.unit === 'hour', canChange = canCancel && !wish && !b.no_show_at, due = b.status === 'confirmed' ? Math.max(0, b.amount_paise - netPaid(b.payments)) : 0
  const { hours } = await getBookable(), pickHour = (name: string, label: string, value: number, list: number[]) => <Field label={label}><select name={name} defaultValue={hh(value)} className={input}>{list.map(h => <option key={h} value={hh(h)}>{hourLabel(h)}</option>)}</select></Field>, span = Array.from({ length: hours.close - hours.open }, (_, i) => hours.open + i)
  const places = b.booking_items.map((i: { spaces: { name: string } }) => i.spaces?.name).join(', '), entry = b.status === 'confirmed' && !b.checked_in_at && parseRange(b.during).end > new Date(), address = (await getContact()).address
  return (
    <>
      <AccountTitle back={['My bookings', '/account/bookings/']} here={b.ref} action={<Badge value={b.status} />}>{b.space_types.name}</AccountTitle>
      {isNew && b.status === 'confirmed' && <Note tone="green" icon="circle-check" className="mb-4 sm:mb-5"><strong>Your booking is confirmed.</strong> We look forward to seeing you!</Note>}
      <div className={`grid items-start gap-4 sm:gap-5 ${entry ? 'lg:grid-cols-[20rem_1fr]' : ''}`}>
        {entry && <Card className="grid justify-items-center text-center"><Qr path={`/staff/bookings/${id}/`} label={`Check-in code for ${b.ref}`} /><p className="mt-3 text-lg font-semibold">{places}</p><p className="text-body">{whenText(b.during)}</p><p className="mt-3 text-sm text-body">Show this code at reception, or give your booking number, <strong className="text-ink">{b.ref}</strong>.</p></Card>}
        <div className="min-w-0 space-y-4 sm:space-y-5">
          {b.checked_in_at && <Note tone="green" icon="circle-check">Checked in {fmtBoth(b.checked_in_at)}</Note>}
          {requests.map(r => <Note key={r.id} tone={r.status === 'approved' ? 'green' : r.status === 'pending' ? 'amber' : 'grey'} icon={r.status === 'pending' ? 'clock' : 'info'}><strong>Cancellation {r.status === 'pending' ? 'requested' : words(r.status).toLowerCase()}.</strong> {r.status === 'pending' ? 'Our team is reviewing your request.' : r.status === 'approved' ? `Refund: ${money(r.refund_paise ?? 0)}.` : 'The booking still stands.'} {r.staff_note}</Note>)}
          {wish && <Note icon="clock" action={<ActionForm action={withdrawChange}><input type="hidden" name="id" value={wish.id} /><button className={btnQuiet}>Withdraw</button></ActionForm>}><strong>You asked for {whenText(wish.during)}.</strong> Our team will answer soon. Until then your booking stays as it is.</Note>}
          {!wish && answered && b.status === 'confirmed' && <Note tone={answered.status === 'approved' ? 'green' : 'grey'} icon={answered.status === 'approved' ? 'circle-check' : 'info'}><strong>{answered.status === 'approved' ? 'Your change was approved.' : `We could not change it to ${whenText(answered.during)}.`}</strong> {answered.staff_note}</Note>}
          {entry && <div className="grid grid-cols-2 gap-2.5"><Link href="/account/visitors/" className={btnQuiet}><Icon name="user-plus" className="size-4.5" />Invite a visitor</Link><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Worksmith, ' + address)}`} target="_blank" rel="noreferrer" className={btnQuiet}><Icon name="map-pin" className="size-4.5" />Open map</a></div>}
          <Card title="Booking"><Rows items={[['Booking', b.ref], ['When', whenText(b.during)], ['Where', places], ['Address', address], ['Notes', b.notes]]} /></Card>
          <Card title="Payment" action={due > 0 ? <Chip tone="amber">{money(due)} to pay at reception</Chip> : b.payments.length > 0 && b.status !== 'cancelled' && <Chip tone="green" icon="check">Paid</Chip>}><Rows items={[['Total', money(b.amount_paise)], ['GST included', b.gst_paise > 0 && money(b.gst_paise)], ['Included hours used', b.covered_hours || null], ...b.payments.map((p: { kind: string; method: string; created_at: string; amount_paise: number }) => [`${words(p.kind)} (${payMethod(p.method)}), ${fmtBoth(p.created_at)}`, `${p.kind === 'refund' ? '−' : ''}${money(p.amount_paise)}`] as [string, React.ReactNode]), ...b.invoices.map((i: { id: string; number: string; kind: string }) => [i.kind === 'invoice' ? 'Invoice' : 'Credit note', <Link key={i.id} href={`/account/invoices/${i.id}/`} className={textLink}>{i.number}</Link>] as [string, React.ReactNode])]} /></Card>
          {canChange && <Card title="Need another day or time?"><p className="mb-4 text-[0.95rem] text-body">Tell us what suits you and our team will confirm it. If the price changes, we will tell you.</p><ActionForm action={requestChange} className="grid gap-3.5 sm:grid-cols-2"><input type="hidden" name="id" value={id} />
            <Field label={hourly ? 'New day' : 'First day'} className={hourly ? 'sm:col-span-2' : ''}><input type="date" name="day" defaultValue={day} min={isoDay()} className={input} /></Field>{hourly ? <>{pickHour('from', 'From', Math.floor(hourOn(day, start)), span)}{pickHour('to', 'To', Math.ceil(hourOn(day, end)), span.map(h => h + 1))}</> : <Field label="Last day"><input type="date" name="end" defaultValue={isoDay(end)} min={isoDay()} className={input} /></Field>}
            <Field label="Message (optional)" className="sm:col-span-2"><input name="message" maxLength={1000} className={input} /></Field><button className={`${btnQuiet} sm:justify-self-start`}><Icon name="calendar-clock" className="size-4.5" />Ask for this change</button></ActionForm></Card>}
          {canCancel && <Card title="Need to cancel?"><p className="mb-4 text-[0.95rem] text-body">Send a request and our team will review it, including any refund.</p><ActionForm action={requestCancellation}><input type="hidden" name="id" value={id} /><Field label="Reason"><textarea name="reason" rows={3} maxLength={1000} className={input} /></Field><button className={`${btnDanger} mt-3 max-sm:w-full`}><Icon name="calendar-x" className="size-4.5" />Send cancellation request</button></ActionForm></Card>}
        </div>
      </div>
    </>
  )
}
