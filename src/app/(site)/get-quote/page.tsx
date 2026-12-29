import { EnquiryPage } from '@/components/enquiry-page'
import { pickSpace } from '@/lib/spaces'

export const metadata = { title: 'Get a Quote', description: 'Ask for a quote for dedicated desks, private cabins, team plans or a virtual office in Gachibowli, Hyderabad.', alternates: { canonical: '/get-quote/' } }

export default async function Quote({ searchParams }: PageProps<'/get-quote'>) {
  return <EnquiryPage kind="quote" space={pickSpace((await searchParams).space)} />
}
