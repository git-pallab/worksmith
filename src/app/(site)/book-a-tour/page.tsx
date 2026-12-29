import { EnquiryPage } from '@/components/enquiry-page'

export const metadata = { title: 'Book a Tour', description: 'Visit Worksmith in Gachibowli, Hyderabad. Pick a day and time to see the desks, cabins and meeting rooms.', alternates: { canonical: '/book-a-tour/' } }

export default function Tour() {
  return <EnquiryPage kind="tour" />
}
