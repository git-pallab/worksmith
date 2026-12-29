import Link from 'next/link'
import { BookingFlow } from '@/components/app/booking-flow'
import { Eyebrow, PageHero } from '@/components/ui'
import { getMe } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'
import { pickSpace } from '@/lib/spaces'

export const metadata = { title: 'Book a Space', description: 'See live availability and book a desk, meeting room or day pass at Worksmith in Gachibowli, Hyderabad.', alternates: { canonical: '/booking-space/' } }

export default async function Booking({ searchParams }: PageProps<'/booking-space'>) {
  const [{ space }, { types, hours }, me] = await Promise.all([searchParams, getBookable(), getMe()])
  return (
    <>
      <PageHero title="Booking" accent="Space" crumb="Booking" image="collaborate.webp" />
      <section className="shell pt-16 lg:pt-24">
        <div className="mx-auto mb-12 max-w-3xl text-center"><Eyebrow className="justify-center">Choose the Perfect Space for You</Eyebrow><h2 className="title">Reserve your Spot in our Creative Hub.</h2><p className="mt-5 leading-7 text-body">See what is free right now and book it in a few steps. Need a dedicated desk, cabin or virtual office? <Link href="/get-quote/" className="font-semibold text-brand underline">Get a quote</Link>.</p></div>
        {me && me.role !== 'member' ? <p className="text-center">You are signed in as staff. <Link href="/staff/bookings/new/" className="font-semibold text-brand underline">Make a front-desk booking</Link>.</p> : types.length ? <BookingFlow types={types} hours={hours} initial={pickSpace(space)} me={me && { email: me.email, name: me.name, phone: me.phone }} /> : <p className="text-center">Online booking is paused. Please <Link href="/contact-us/" className="text-brand underline">contact us</Link>.</p>}
      </section>
    </>
  )
}
