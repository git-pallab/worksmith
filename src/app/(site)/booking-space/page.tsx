import Link from 'next/link'
import { z } from 'zod'
import { BookingFlow } from '@/components/app/booking-flow'
import { Card } from '@/components/app/kit'
import { PageHead } from '@/components/ui'
import { getMe } from '@/lib/auth'
import { getBookable } from '@/lib/catalog'
import { pickSpace } from '@/lib/spaces'

export const metadata = { title: 'Book a Space', description: 'Book a desk, meeting room, podcast studio or day pass at Worksmith in Gachibowli, Hyderabad. Choose a time and pay online.', alternates: { canonical: '/booking-space/' } }

// Answers from the search on the homepage. Anything unreadable is ignored.
const wishes = z.object({
  date: z.iso.date().optional().catch(undefined),
  from: z.string().regex(/^\d\d:00$/).transform(v => parseInt(v)).optional().catch(undefined),
  people: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
})

export default async function Booking({ searchParams }: PageProps<'/booking-space'>) {
  const [q, { types, hours }, me] = await Promise.all([searchParams, getBookable(), getMe()])
  const link = 'font-semibold text-brand-dark underline underline-offset-3', staff = me && me.role !== 'member'
  return (
    <section className="shell pb-16 lg:pb-20">
      {staff || !types.length ? <><PageHead crumbs={[['Book a space']]} title="Book a space" /><div className="mt-6"><Card>{staff ? <p>You are signed in as staff. <Link href="/staff/bookings/new/" className={link}>Make a front-desk booking</Link>.</p> : <p>Online booking is paused. Please <Link href="/contact-us/" className={link}>contact us</Link>.</p>}</Card></div></>
        : <><BookingFlow types={types} hours={hours} wish={{ space: pickSpace(q.space), ...wishes.parse(q) }} me={me && { email: me.email, name: me.name, phone: me.phone }} />
          <p className="mt-8 text-body">Need a dedicated desk, a private cabin or a virtual office? <Link href="/get-quote/" className={link}>Get a quote</Link>.</p></>}
    </section>
  )
}
