import { InvoiceList, invoiceRow } from '@/components/app/invoice-list'
import { AccountTitle } from '@/components/app/kit'
import { requireMe } from '@/lib/auth'
import { userClient } from '@/lib/supabase/server'

export default async function Invoices() {
  await requireMe('/account/invoices/')
  const { data, error } = await (await userClient()).from('invoice_list').select(invoiceRow).order('issued_on', { ascending: false }).order('number', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  return <><AccountTitle back={['Account', '/account/more/']}>Invoices</AccountTitle><InvoiceList rows={data as never} base="/account/invoices/" empty="No invoices yet. They appear here after a paid booking or when a membership starts." /></>
}
