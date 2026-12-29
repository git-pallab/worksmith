import { ActionForm } from '@/components/app/form'
import { btn, Card, Field, input, PageTitle } from '@/components/app/kit'
import { WebsiteTabs } from '@/components/app/website-tabs'
import { contactSchema, socials } from '@/lib/content'
import { editContent } from '@/lib/staff-content'
import { saveContact } from '../../../content-actions'

export default async function ContactDetails() {
  const { value, updated_at } = await editContent('contact'), c = contactSchema.parse(value)
  return (
    <>
      <PageTitle>Website</PageTitle><WebsiteTabs current="contact" />
      <Card className="max-w-2xl"><ActionForm action={saveContact} guard className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="updated_at" value={updated_at} />
        <Field label="Phone"><input name="phone" type="tel" maxLength={30} defaultValue={c.phone} className={input} /></Field><Field label="Email"><input name="email" type="email" maxLength={254} defaultValue={c.email} className={input} /></Field>
        <Field label="Address" className="sm:col-span-2"><textarea name="address" rows={2} maxLength={400} defaultValue={c.address} className={input} /></Field>
        <p className="text-sm text-body sm:col-span-2">The address printed on invoices is separate: change it in Settings. Leave a social page empty to hide its link in the footer.</p>
        {socials.map(([k, name, host]) => <Field key={k} label={name}><input name={k} inputMode="url" maxLength={300} placeholder={`https://www.${host}/…`} defaultValue={c[k]} className={input} /></Field>)}
        <button className={`${btn} sm:col-span-2`}>Save contact details</button></ActionForm></Card>
    </>
  )
}
