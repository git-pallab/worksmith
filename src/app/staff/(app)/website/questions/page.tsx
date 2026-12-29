import { FaqForm } from '@/components/app/faq-form'
import { PageTitle } from '@/components/app/kit'
import { WebsiteTabs } from '@/components/app/website-tabs'
import { faqsSchema } from '@/lib/content'
import { editContent } from '@/lib/staff-content'

export default async function Questions() {
  const { value, updated_at } = await editContent('faqs')
  return <><PageTitle>Website</PageTitle><WebsiteTabs current="questions" /><p className="mb-5 text-body">Shown on the homepage and the Pricing page, in this order.</p><FaqForm value={faqsSchema.parse(value)} updated={updated_at} /></>
}
