import Link from 'next/link'
import { ActionForm } from '@/components/app/form'
import { btn, Card, Field, input, PageTitle, textLink } from '@/components/app/kit'
import { WebsiteTabs } from '@/components/app/website-tabs'
import { plansSchema } from '@/lib/content'
import { plans } from '@/lib/site'
import { editContent } from '@/lib/staff-content'
import { savePlanTexts } from '../../../content-actions'

export default async function Plans() {
  const { value, updated_at } = await editContent('plans'), texts = plansSchema.parse(value)
  return (
    <>
      <PageTitle>Website</PageTitle><WebsiteTabs current="plans" /><p className="mb-5 text-body">The three plans on the homepage and the Pricing page. Prices are in <Link href="/staff/spaces/" className={textLink}>Spaces & prices</Link>.</p>
      <ActionForm action={savePlanTexts} guard className="grid gap-5 xl:grid-cols-3"><input type="hidden" name="updated_at" value={updated_at} />{plans.map(({ priceKey: k, per }) => <Card key={k} title={`Price per ${per.toLowerCase()}`}><div className="grid gap-3"><Field label="Name"><input name={`${k}-name`} maxLength={80} defaultValue={texts[k]?.name} className={input} /></Field><Field label="Short text"><input name={`${k}-text`} maxLength={200} defaultValue={texts[k]?.text} className={input} /></Field><Field label="What is included, one per line"><textarea name={`${k}-items`} rows={11} maxLength={4000} defaultValue={texts[k]?.items.join('\n')} className={input} /></Field></div></Card>)}<button className={`${btn} xl:col-span-3 sm:justify-self-start`}>Save plans</button></ActionForm>
    </>
  )
}
