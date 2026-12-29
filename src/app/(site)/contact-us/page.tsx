import { Contact } from '@/components/sections'
import { PageHero } from '@/components/ui'

export const metadata = { title: 'Contact Us', description: 'Call, email or visit Worksmith, a coworking space in Gachibowli, Hyderabad.', alternates: { canonical: '/contact-us/' } }

export default function ContactPage() {
  return <><PageHero title="Contact" accent="Us" crumb="Contact Us" image="hero-2.jpg" /><div className="pt-16 lg:pt-28"><Contact /></div></>
}
