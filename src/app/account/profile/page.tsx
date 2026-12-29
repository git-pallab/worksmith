import { saveProfile } from '@/app/customer-actions'
import { BillingFields } from '@/components/app/billing-fields'
import { ActionForm } from '@/components/app/form'
import { btn, Card, Field, input, PageTitle } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'

export default async function Profile() {
  const me = await requireMe('/account/profile/')
  return <><PageTitle>Profile</PageTitle><Card className="max-w-lg"><ActionForm action={saveProfile} className="grid gap-4"><Field label="Email"><input className={input} value={me.email} disabled readOnly /></Field><Field label="Full name"><input name="name" autoComplete="name" defaultValue={me.name ?? ''} className={input} /></Field><Field label="Phone number"><input name="phone" type="tel" autoComplete="tel" defaultValue={me.phone ?? ''} className={input} /></Field><fieldset className="grid gap-4 border-t border-black/10 pt-4"><legend className="sr-only">Invoice details</legend><p className="text-sm text-body">For GST invoices to your business. Used for your next bookings.</p><BillingFields value={me.billing} /></fieldset><button className={btn}>Save</button></ActionForm></Card></>
}
