import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { payDemo, releaseHold, setBookingBilling, spendIncludedHours } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { Countdown } from '@/components/app/countdown'
import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Rows } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'
import { getRoomHours } from '@/lib/billing'
import { isDemo } from '@/lib/demo'
import { isoDay, money, parseRange, whenText } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export const metadata = { title: 'Payment', robots: { index: false } }

export default async function Checkout({ params }: PageProps<'/checkout/[id]'>) {
  const { id } = await params
  const me = await requireMe(`/checkout/${id}/`)
  const { data: b } = await (await userClient()).from('bookings').select('*, space_types(name, unit, included_hours), booking_items(spaces(name))').eq('id', id).eq('user_id', me.id).maybeSingle()
  if (!b) notFound()
  if (b.status !== 'held' && b.status !== 'expired') redirect(`/account/bookings/${id}/`)
  const live = b.status === 'held' && Date.parse(b.hold_expires_at) > Date.now()
  const { start, end } = parseRange(b.during), hours = (+end - +start) / 36e5
  const options = live && b.space_types.unit === 'hour' && b.space_types.included_hours ? await getRoomHours(isoDay(start)) : []
  const cover = options.toSorted((x, y) => (y.included - y.used) - (x.included - x.used))[0]
  return (
    <section className="shell max-w-2xl py-12 lg:py-20">
      <h1 className="mb-6 text-3xl">{live ? 'Review and pay' : 'Your reservation time ran out'}</h1>
      {!live ? <Card><p className="mb-5 text-body">Nothing was charged and the space has been released. You are welcome to book again.</p><Link href="/booking-space/" className={btn}>Book again</Link></Card> : <Card>
        <p className="mb-4 bg-mist p-3">We are holding this space for you for <Countdown until={b.hold_expires_at} /></p>
        <Rows items={[['Booking', b.ref], ['Space', b.space_types.name], ['Where', b.booking_items.map((i: { spaces: { name: string } }) => i.spaces?.name).join(', ')], ['When', whenText(b.during)], ['GST included', money(b.gst_paise)], ['Total', <span key="t" className="text-xl font-bold">{money(b.amount_paise)}</span>]]} />
        {cover && <div className="mt-6 border-l-4 border-green-700 bg-green-50 p-4"><p className="font-semibold">{cover.company} has {cover.included - cover.used} included room hours left for that month.</p>{cover.included - cover.used >= hours ? <ActionForm action={spendIncludedHours} className="mt-3"><input type="hidden" name="id" value={id} /><button className={`${btn} w-full`}>Use {hours} included hour{hours > 1 ? 's' : ''}, pay nothing</button></ActionForm> : <p className="mt-1 text-sm">This booking needs {hours}, so it has to be paid for.</p>}</div>}
        <details className="mt-4 border-y border-black/10 py-2" open={!!b.billing_gstin}><summary className="min-h-11 cursor-pointer py-2 font-semibold">{b.billing_gstin ? `Invoice to ${b.billing_name}, ${b.billing_gstin}` : 'Need a GST invoice for your business?'}</summary><ActionForm action={setBookingBilling} className="grid gap-3 py-2"><input type="hidden" name="id" value={id} /><BillingFields value={{ billing_name: b.billing_name, gstin: b.billing_gstin, billing_address: b.billing_address }} /><button className={btnQuiet}>Save invoice details</button></ActionForm></details>
        {isDemo() ? <div className="mt-6"><p className="mb-4 border-l-4 border-amber-500 bg-amber-50 p-3 text-sm">Demo payment: no money is charged. Razorpay will open here on the live site.</p><ActionForm action={payDemo}><input type="hidden" name="id" value={id} /><button className={`${btn} w-full`}>Pay {money(b.amount_paise)}</button></ActionForm></div>
          : <p role="alert" className="mt-6 font-medium text-brand">Online payment is not available yet. Please contact us to complete this booking.</p>}
        <ActionForm action={releaseHold} className="mt-3"><input type="hidden" name="id" value={id} /><button className={`${btnQuiet} w-full`}>Release this space</button></ActionForm>
      </Card>}
    </section>
  )
}
