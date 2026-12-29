import { RichText } from '@/components/rich-text'
import { PageHero } from '@/components/ui'
import { getLegal } from '@/lib/content'

export const metadata = { title: 'Privacy Policy', description: 'How Worksmith collects, uses and protects your personal information.', alternates: { canonical: '/privacy-policy/' } }

export default async function Page() {
  return <><PageHero title="Privacy" accent="Policy" crumb="Privacy Policy" image="hero-2.jpg" /><div className="shell max-w-4xl pt-14"><RichText doc={await getLegal('privacy-policy')} /></div></>
}
