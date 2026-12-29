import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { requestCancellation } from '@/app/customer-actions'
import { ActionForm } from '@/components/app/form'
import { Badge, btnQuiet, Card, Field, input, PageTitle, Rows } from '@/components/app/kit'
import { Qr } from '@/components/app/qr'
import { requireMe } from '@/lib/auth'
import { fmtBoth, money, parseRange, payMethod, whenText, words } from '@/lib/format'
import { getContact } from '@/lib/content'
import { userClient } from '@/lib/supabase/server'

export default async function Booking({ params, searchParams }: PageProps<'/account/bookings/[id]'>) {
  const [{ id }, { new: isNew }] = await Promise.all([params, searchParams])
  const me = await requireMe(`/account/bookings/${id}/`)
  const { data: b } = await (await userClient()).from('bookings').select('*, space_types(name), booking_items(id, spaces(name)), payments(*), cancellation_requests(*), invoices(id, number, kind)').eq('id', id).eq('user_id', me.id).maybeSingle()
  if (!b) notFound()
  if (b.status === 'held') redirect(`/checkout/${id}/`)
  const requests = (b.cancellation_requests as { id: string; status: string; refund_paise: number | null; staff_note: string | null; created_at: string }[]).sort((a, c) => a.created_at.localeCompare(c.created_at))
  const canCancel = b.status === 'confirmed' && !b.checked_in_at && parseRange(b.during).start > new Date() && !requests.some(r => r.status === 'pending')
  return (
    <div className="space-y-5">
      {isNew && b.status === 'confirmed' && <p role="status" className="bg-green-700 p-4 font-semibold text-white">Your booking is confirmed. We look forward to seeing you!</p>}
      <PageTitle action={<Badge value={b.status} />}>{b.space_types.name}</PageTitle>
      <Card><Rows items={[['Booking', b.ref], ['When', whenText(b.during)], ['Where', b.booking_items.map((i: { spaces: { name: string } }) => i.spaces?.name).join(', ')], ['Address', (await getContact()).address], ['Total', money(b.amount_paise)], ['GST included', b.gst_paise > 0 && money(b.gst_paise)], ['Included hours used', b.covered_hours || null], ['Notes', b.notes]]} /></Card>
      {b.status === 'confirmed' && !b.checked_in_at && parseRange(b.during).end > new Date() && <Card title="Check-in code"><div className="flex flex-wrap items-center gap-5"><Qr path={`/staff/bookings/${id}/`} label={`Check-in code for ${b.ref}`} /><p className="min-w-52 flex-1 text-body">Show this code at reception when you arrive, or give your booking number, <strong className="text-ink">{b.ref}</strong>. <Link href="/account/visitors/" className="font-semibold text-brand underline">Expecting a visitor?</Link></p></div></Card>}
      {b.checked_in_at && <p className="font-semibold text-green-700">Checked in {fmtBoth(b.checked_in_at)}</p>}
      {b.payments.length > 0 && <Card title="Payments"><Rows items={[...b.payments.map((p: { kind: string; method: string; created_at: string; amount_paise: number }) => [`${words(p.kind)} (${payMethod(p.method)}), ${fmtBoth(p.created_at)}`, `${p.kind === 'refund' ? '−' : ''}${money(p.amount_paise)}`] as [string, React.ReactNode]), ...b.invoices.map((i: { id: string; number: string; kind: string }) => [i.kind === 'invoice' ? 'Invoice' : 'Credit note', <Link key={i.id} href={`/account/invoices/${i.id}/`} className="text-brand underline">{i.number}</Link>] as [string, React.ReactNode])]} /></Card>}
      {requests.length > 0 && <Card title="Cancellation">{requests.map(r => <div key={r.id} className="mb-3"><Badge value={r.status} /><p className="mt-2 text-body">{r.status === 'pending' ? 'Our team is reviewing your request.' : r.status === 'approved' ? `Cancelled. Refund: ${money(r.refund_paise ?? 0)}.` : 'Your request was declined and the booking still stands.'} {r.staff_note}</p></div>)}</Card>}
      {canCancel && <Card title="Need to cancel?"><p className="mb-4 text-sm text-body">Send a request and our team will review it, including any refund.</p><ActionForm action={requestCancellation}><input type="hidden" name="id" value={id} /><Field label="Reason"><textarea name="reason" rows={3} maxLength={1000} className={input} /></Field><button className={`${btnQuiet} mt-3`}>Send cancellation request</button></ActionForm></Card>}
      <Link href="/account/" className="inline-block py-2 font-semibold text-brand">Back to all bookings</Link>
    </div>
  )
}
