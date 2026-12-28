import { FormPage } from '@/components/form-page'
import { pickSpace } from '@/lib/spaces'

export const metadata = { title: 'Book a Space', alternates: { canonical: '/booking-space/' } }

export default async function Booking({ searchParams }: PageProps<'/booking-space'>) {
  return <FormPage kind="booking" space={pickSpace((await searchParams).space)} hero={['Booking', 'Space']} crumb="Booking" heroImage="collaborate.webp" eyebrow="Choose the Perfect Space for You" title="Reserve your Spot in our Creative Hub." text="Tell us what you need and when. We will check availability and confirm with you." image="desk-window.webp" formTitle="Book Your Space Today!" />
}
