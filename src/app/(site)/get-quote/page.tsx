import { FormPage } from '@/components/form-page'
import { pickSpace } from '@/lib/spaces'

export const metadata = { title: 'Get a Quote', description: 'Ask for a quote for dedicated desks, private cabins, team plans or a virtual office in Gachibowli, Hyderabad.', alternates: { canonical: '/get-quote/' } }

export default async function Quote({ searchParams }: PageProps<'/get-quote'>) {
  return <FormPage kind="quote" space={pickSpace((await searchParams).space)} hero={['Get a', 'Quote']} crumb="Get a Quote" heroImage="md-cabins.webp" eyebrow="Pricing for Your Team" title="A Workspace Priced Around You." text="Share your team size and start date, and we will prepare a quote for you." image="flexible-desks.webp" formTitle="Request Your Quote" />
}
