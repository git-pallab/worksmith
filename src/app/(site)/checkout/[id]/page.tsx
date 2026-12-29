import Image from 'next/image'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { payDemo, releaseHold, setBookingBilling, spendIncludedHours } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { Countdown } from '@/components/app/countdown'
import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Rows } from '@/components/app/kit'
import { Steps } from '@/components/app/steps'
import { Icon } from '@/components/icon'
import { PageHead } from '@/components/ui'
import { requireMe } from '@/lib/auth'
import { getRoomHours } from '@/lib/billing'
import { isDemo } from '@/lib/demo'
import { isoDay, money, parseRange, whenText } from '@/lib/format'
import { spaceImage } from '@/lib/spaces'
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
  const where = b.booking_items.map((i: { spaces: { name: string } }) => i.spaces?.name).join(', '), crumbs: [string, string?][] = [['Book a space', '/booking-space/'], ['Payment']]
  if (!live) return (
    <section className="shell pb-16 lg:pb-20"><PageHead crumbs={crumbs} title="Your reservation time ran out" /><div className="mt-6 max-w-2xl"><Card><p className="mb-5 text-body">Nothing was charged and the space has been released. You are welcome to book again.</p><Link href="/booking-space/" className={btn}>Book again</Link></Card></div></section>
  )
  return (
    <section className="shell pb-16 lg:pb-20">
      <PageHead crumbs={crumbs} title="Review and pay" side={<Steps at={2} />} />
      <p className="mt-5 flex items-center gap-2.5 rounded-xl bg-amber-50 p-4 text-amber-950"><Icon name="timer" className="size-5" /><span>We are holding this space for you for <Countdown until={b.hold_expires_at} /></span></p>
      <div className="mt-4.5 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-4.5">
          {cover && <div className="rounded-xl border border-green-800/30 bg-green-50 p-5"><p className="font-semibold">{cover.company} has {cover.included - cover.used} included room hours left for that month.</p>{cover.included - cover.used >= hours ? <ActionForm action={spendIncludedHours} className="mt-3"><input type="hidden" name="id" value={id} /><button className={`${btn} w-full`}>Use {hours} included hour{hours > 1 ? 's' : ''}, pay nothing</button></ActionForm> : <p className="mt-1 text-sm">This booking needs {hours}, so it has to be paid for.</p>}</div>}
          <Card title="Invoice"><details open={!!b.billing_gstin}><summary className="min-h-11 rounded-md py-2 font-semibold">{b.billing_gstin ? `Invoice to ${b.billing_name}, ${b.billing_gstin}` : 'Need a GST invoice for your business?'}</summary><ActionForm action={setBookingBilling} className="grid gap-3 py-2"><input type="hidden" name="id" value={id} /><BillingFields value={{ billing_name: b.billing_name, gstin: b.billing_gstin, billing_address: b.billing_address }} /><button className={btnQuiet}>Save invoice details</button></ActionForm></details></Card>
          <Card title="Payment">
            {isDemo() ? <><p className="mb-4 rounded-lg bg-amber-50 p-3.5 text-sm text-amber-950">Demo payment: no money is charged. Razorpay will open here on the live site.</p><ActionForm action={payDemo}><input type="hidden" name="id" value={id} /><button className={`${btn} min-h-12.5 w-full gap-2`}><Icon name="lock" className="size-4.5" />Pay {money(b.amount_paise)}</button></ActionForm></>
              : <p role="alert" className="font-medium text-brand-dark">Online payment is not available yet. Please contact us to complete this booking.</p>}
          </Card>
        </div>
        <aside aria-label="Your booking" className="rounded-xl border border-line bg-white p-5 max-lg:order-first">
          <Image src={spaceImage(b.space_type)} alt="" width={640} height={360} sizes="(max-width: 1024px) 100vw, 320px" className="mb-3.5 aspect-16/9 w-full rounded-lg object-cover" />
          <h2 className="text-xl">{where}</h2><p className="mt-1 mb-3 text-body">{whenText(b.during)}</p>
          <Rows items={[['Booking', b.ref], ['Space', b.space_types.name], ['GST included', money(b.gst_paise)], ['Total', <span key="v" className="text-xl font-bold">{money(b.amount_paise)}</span>]]} />
          <ActionForm action={releaseHold} className="mt-3"><input type="hidden" name="id" value={id} /><button className={`${btnQuiet} w-full`}>Release this space</button></ActionForm>
        </aside>
      </div>
    </section>
  )
}
