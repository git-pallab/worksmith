import { RichText } from '@/components/rich-text'
import { PageHero } from '@/components/ui'
import { getLegal } from '@/lib/content'

export const metadata = { title: 'Terms & Conditions', description: 'The terms for using the Worksmith website, bookings and workspaces in Hyderabad.', alternates: { canonical: '/terms-conditions/' } }

export default async function Page() {
  return <><PageHero title="Terms &" accent="Conditions" crumb="Terms & Conditions" image="hero-2.jpg" /><div className="shell max-w-4xl pt-14"><RichText doc={await getLegal('terms-conditions')} /></div></>
}
