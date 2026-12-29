import { RichText } from '@/components/rich-text'
import { PageHead } from '@/components/ui'
import { getLegal } from '@/lib/content'

export const metadata = { title: 'Privacy Policy', description: 'How Worksmith collects, uses and protects your personal information.', alternates: { canonical: '/privacy-policy/' } }

export default async function Page() {
  return <div className="shell pb-16 lg:pb-20"><PageHead crumbs={[['Privacy Policy']]} title="Privacy Policy" /><div className="mt-4 max-w-4xl"><RichText doc={await getLegal('privacy-policy')} /></div></div>
}
