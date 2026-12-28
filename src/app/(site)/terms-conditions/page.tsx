import { PageHero } from '@/components/ui'
import legal from '@/content/legal.json'

export const metadata = { title: 'Terms & Conditions', alternates: { canonical: '/terms-conditions/' } }

export default function Page() {
  return <><PageHero title="Terms &" accent="Conditions" crumb="Terms & Conditions" image="hero-2.jpg" /><div className="prose shell max-w-4xl pt-14" dangerouslySetInnerHTML={{ __html: legal['terms-conditions'] }} /></>
}
