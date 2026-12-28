import { PageHero } from '@/components/ui'
import legal from '@/content/legal.json'

export const metadata = { title: 'Privacy Policy', alternates: { canonical: '/privacy-policy/' } }

export default function Page() {
  return <><PageHero title="Privacy" accent="Policy" crumb="Privacy Policy" image="hero-2.jpg" /><div className="prose shell max-w-4xl pt-14" dangerouslySetInnerHTML={{ __html: legal['privacy-policy'] }} /></>
}
