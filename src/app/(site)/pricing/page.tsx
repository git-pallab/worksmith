import { Faq, Plans } from '@/components/sections'
import { TourStrip } from '@/components/tour-strip'
import { PageHero } from '@/components/ui'

export const metadata = { title: 'Membership Plans & Pricing', description: 'Prices for day passes, weekly plans and team memberships at Worksmith in Gachibowli, Hyderabad.', alternates: { canonical: '/pricing/' } }

export default function Pricing() {
  return <><PageHero title="Membership" accent="Plans" crumb="Pricing" image="day-passes.webp" /><div className="py-16 lg:py-28"><Plans /></div><TourStrip /><div className="pt-16 lg:pt-28"><Faq /></div></>
}
