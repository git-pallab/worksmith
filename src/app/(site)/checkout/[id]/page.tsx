import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { payDemo, releaseHold } from '@/app/customer-actions'
import { Countdown } from '@/components/app/countdown'
import { ActionForm } from '@/components/app/form'
import { btn, btnQuiet, Card, Rows } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'
import { isDemo } from '@/lib/demo'
import { money, whenText } from '@/lib/format'
import { userClient } from '@/lib/supabase/server'

export const metadata = { title: 'Payment', robots: { index: false } }

export default async function Checkout({ params }: PageProps<'/checkout/[id]'>) {
  const { id } = await params
  const me = await requireMe(`/checkout/${id}/`)
  const { data: b } = await (await userClient()).from('bookings').select('*, space_types(name), booking_items(spaces(name))').eq('id', id).eq('user_id', me.id).maybeSingle()
  if (!b) notFound()
  if (b.status !== 'held' && b.status !== 'expired') redirect(`/account/bookings/${id}/`)
  const live = b.status === 'held' && Date.parse(b.hold_expires_at) > Date.now()
  return (
    <section className="shell max-w-2xl py-12 lg:py-20">
      <h1 className="mb-6 text-3xl">{live ? 'Review and pay' : 'Your reservation time ran out'}</h1>
      {!live ? <Card><p className="mb-5 text-body">Nothing was charged and the space has been released. You are welcome to book again.</p><Link href="/booking-space/" className={btn}>Book again</Link></Card> : <Card>
        <p className="mb-4 bg-mist p-3">We are holding this space for you for <Countdown until={b.hold_expires_at} /></p>
        <Rows items={[['Booking', b.ref], ['Space', b.space_types.name], ['Where', b.booking_items.map((i: { spaces: { name: string } }) => i.spaces?.name).join(', ')], ['When', whenText(b.during)], ['GST included', money(b.gst_paise)], ['Total', <span key="t" className="text-xl font-bold">{money(b.amount_paise)}</span>]]} />
        {isDemo() ? <div className="mt-6"><p className="mb-4 border-l-4 border-amber-500 bg-amber-50 p-3 text-sm">Demo payment: no money is charged. Razorpay will open here on the live site.</p><ActionForm action={payDemo}><input type="hidden" name="id" value={id} /><button className={`${btn} w-full`}>Pay {money(b.amount_paise)}</button></ActionForm></div>
          : <p role="alert" className="mt-6 font-medium text-brand">Online payment is not available yet. Please contact us to complete this booking.</p>}
        <ActionForm action={releaseHold} className="mt-3"><input type="hidden" name="id" value={id} /><button className={`${btnQuiet} w-full`}>Release this space</button></ActionForm>
      </Card>}
    </section>
  )
}
