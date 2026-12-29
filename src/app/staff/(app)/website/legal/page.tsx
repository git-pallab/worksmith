import { Editor } from '@/components/app/editor'
import { ActionForm } from '@/components/app/form'
import { btn, PageTitle, Tabs } from '@/components/app/kit'
import { WebsiteTabs } from '@/components/app/website-tabs'
import { legalPages } from '@/lib/content'
import { cleanDoc } from '@/lib/rich-text'
import { editContent } from '@/lib/staff-content'
import { saveLegal } from '../../../content-actions'

export default async function Legal({ searchParams }: PageProps<'/staff/website/legal'>) {
  const { page } = await searchParams, [key, title] = legalPages.find(([k]) => k === page) ?? legalPages[0], { value, updated_at } = await editContent(key)
  return (
    <>
      <PageTitle>Website</PageTitle><WebsiteTabs current="legal" /><Tabs current={key} items={legalPages.map(([k, label]) => ({ key: k, label, href: `/staff/website/legal/?page=${k}` }))} />
      <p className="mb-5 text-body">Change the “Last Updated” date in the text when you edit it, and have a lawyer check important changes.</p>
      <ActionForm key={key} action={saveLegal} guard className="grid max-w-4xl gap-4"><input type="hidden" name="key" value={key} /><input type="hidden" name="updated_at" value={updated_at} /><Editor name="body" label={title} value={cleanDoc(value) ?? { type: 'doc' }} /><button className={btn}>Save {title}</button></ActionForm>
    </>
  )
}
