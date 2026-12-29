import { RichText } from '@/components/rich-text'
import { PageHead } from '@/components/ui'
import { getLegal } from '@/lib/content'

export const metadata = { title: 'Terms & Conditions', description: 'The terms for using the Worksmith website, bookings and workspaces in Hyderabad.', alternates: { canonical: '/terms-conditions/' } }

export default async function Page() {
  return <div className="shell pb-16 lg:pb-20"><PageHead crumbs={[['Terms & Conditions']]} title="Terms & Conditions" /><div className="mt-4 max-w-4xl"><RichText doc={await getLegal('terms-conditions')} /></div></div>
}
