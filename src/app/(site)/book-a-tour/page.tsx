import { FormPage } from '@/components/form-page'

export const metadata = { title: 'Book a Tour', description: 'Visit Worksmith in Gachibowli, Hyderabad. Pick a day and time to see the desks, cabins and meeting rooms.', alternates: { canonical: '/book-a-tour/' } }

export default function Tour() {
  return <FormPage kind="tour" hero={['Book a', 'Tour']} crumb="Book a Tour" heroImage="hero-3.jpg" eyebrow="Visit Worksmith" title="See the Space Before You Decide." text="Choose a day and time that suits you. We will show you the desks, rooms and amenities." image="virtual-office.webp" formTitle="Schedule Your Visit" />
}
