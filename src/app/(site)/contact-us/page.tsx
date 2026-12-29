import { EnquiryPage } from '@/components/enquiry-page'

export const metadata = { title: 'Contact Us', description: 'Call, email or visit Worksmith, a coworking space in Gachibowli, Hyderabad.', alternates: { canonical: '/contact-us/' } }

export default function ContactPage() {
  return <EnquiryPage kind="contact" />
}
